/**
 * POST /api/contact: contact form endpoint.
 * =============================================================
 * The browser sends the form here; this function validates it, filters
 * spam, and forwards it to your n8n webhook. The webhook URL and secret
 * live ONLY in server-side environment variables, never in the browser.
 *
 * Runs in three places, always this same code:
 *   - VPS (production): server/server.mjs imports it (Node 24 runs .ts natively). See docs/DEPLOY-VPS.md.
 *   - Vercel (alternative): as a Vercel Function.
 *   - `npm run dev`: through the contactApiDev Vite middleware.
 * The VPS server rewrites X-Forwarded-For to the single, verified client IP before calling POST().
 *
 * Required environment variables (VPS: /opt/portfolio/portfolio.env; Vercel: Project → Settings → Environment Variables):
 *   CONTACT_WEBHOOK_URL      n8n *production* webhook URL, e.g. https://you.app.n8n.cloud/webhook/portfolio-contact
 *   CONTACT_WEBHOOK_SECRET   long random string; n8n checks it via Header Auth (header: X-Webhook-Secret).
 *                            Also used as the salt for the IP hash sent to n8n (raw IPs never leave Vercel).
 *
 * Local development: `npm run dev` serves this same handler (see the
 * `contactApiDev` plugin in astro.config.mjs) and reads the variables from `.env`.
 *
 * Responses (JSON):
 *   200 { ok: true }
 *   400 { ok: false, error: 'validation', fields: { name?: string, ... } }
 *   403 { ok: false, error: 'forbidden' }       cross-site request
 *   413 { ok: false, error: 'too_large' }
 *   415 { ok: false, error: 'unsupported' }
 *   429 { ok: false, error: 'rate_limited' }
 *   502 { ok: false, error: 'upstream' }        n8n unreachable / returned an error
 *   503 { ok: false, error: 'not_configured' }  env vars missing
 *
 * NOTE: the field rules below are mirrored in src/components/home/ContactForm.astro
 * for instant client-side feedback. The server is the source of truth.
 */

import { createHash } from 'node:crypto';

export const BUDGETS = {
  'under-1k': 'Under $1,000',
  '1k-3k': '$1,000 – $3,000',
  '3k-7.5k': '$3,000 – $7,500',
  '7.5k-plus': '$7,500+',
  'not-sure': 'Not sure yet',
} as const;

const LIMITS = {
  name: { min: 2, max: 100 },
  email: { max: 254 },
  company: { max: 120 },
  description: { min: 20, max: 5000 },
};

const MAX_BODY_BYTES = 20_000;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

// Best-effort in-memory rate limit (per function instance): 5 submissions / 10 min / IP.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

type Fields = { name: string; email: string; company: string; budget: string; description: string };
type FieldErrors = Partial<Record<keyof Fields, string>>;

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
  });

const clean = (v: unknown, max = 10_000) =>
  typeof v === 'string'
    ? v
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '') // strip control chars (keep \t \n \r)
        .trim()
        .slice(0, max)
    : '';

export function validate(input: Record<string, unknown>): { data: Fields; errors: FieldErrors } {
  const data: Fields = {
    name: clean(input.name, 200).replace(/\s+/g, ' '),
    email: clean(input.email, 300).toLowerCase(),
    company: clean(input.company, 200).replace(/\s+/g, ' '),
    budget: clean(input.budget, 40),
    description: clean(input.description, 6000),
  };
  const errors: FieldErrors = {};

  if (data.name.length < LIMITS.name.min) errors.name = 'Please enter your full name.';
  else if (data.name.length > LIMITS.name.max) errors.name = `Please keep your name under ${LIMITS.name.max} characters.`;

  if (!data.email) errors.email = 'Please enter your email address.';
  else if (data.email.length > LIMITS.email.max || !EMAIL_RE.test(data.email))
    errors.email = 'Please enter a valid email address.';

  if (data.company.length > LIMITS.company.max)
    errors.company = `Please keep the company name under ${LIMITS.company.max} characters.`;

  if (!(data.budget in BUDGETS)) errors.budget = 'Please choose an estimated budget.';

  if (data.description.length < LIMITS.description.min)
    errors.description = `Please describe your project in at least ${LIMITS.description.min} characters.`;
  else if (data.description.length > LIMITS.description.max)
    errors.description = `Please keep the description under ${LIMITS.description.max} characters.`;

  return { data, errors };
}

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  // Keep memory bounded. On a long-running server (VPS), drop only expired entries first,
  // so a flood of new IPs can't wipe the counters of an active abuser.
  if (hits.size > 5000) {
    for (const [key, times] of hits) if (!times.some((t) => now - t < WINDOW_MS)) hits.delete(key);
    if (hits.size > 5000) hits.clear();
  }
  return recent.length > MAX_PER_WINDOW;
}

/** Reject requests whose Origin is a different site (basic CSRF protection). */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true; // non-browser clients / some privacy setups omit it
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(request: Request): Promise<Response> {
  if (!sameOrigin(request)) return json(403, { ok: false, error: 'forbidden' });

  if (!(request.headers.get('content-type') ?? '').includes('application/json'))
    return json(415, { ok: false, error: 'unsupported' });

  const raw = await request.text();
  if (raw.length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('not an object');
    body = parsed as Record<string, unknown>;
  } catch {
    return json(400, { ok: false, error: 'validation', fields: {} });
  }

  // Honeypot: real users never see or fill the "website" field. Bots do.
  // Pretend success so bots don't learn they were blocked.
  if (clean(body.website)) return json(200, { ok: true });

  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown';
  if (rateLimited(ip)) return json(429, { ok: false, error: 'rate_limited' });

  const { data, errors } = validate(body);
  if (Object.keys(errors).length) return json(400, { ok: false, error: 'validation', fields: errors });

  const webhookUrl = process.env.CONTACT_WEBHOOK_URL;
  const secret = process.env.CONTACT_WEBHOOK_SECRET;
  if (!webhookUrl || !secret) {
    console.error('[contact] CONTACT_WEBHOOK_URL or CONTACT_WEBHOOK_SECRET is not set');
    return json(503, { ok: false, error: 'not_configured' });
  }

  // Privacy: n8n only receives a salted hash of the IP (for per-IP rate limits), never the IP itself.
  const ipHash = ip === 'unknown' ? '' : createHash('sha256').update(`${secret}:${ip}`).digest('hex').slice(0, 24);
  const payload = {
    ...data,
    ipHash,
    budgetLabel: BUDGETS[data.budget as keyof typeof BUDGETS],
    source: 'portfolio-contact-form',
    page: clean(body.page, 300),
    submittedAt: new Date().toISOString(),
  };

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Webhook-Secret': secret },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 429) return json(429, { ok: false, error: 'rate_limited' });
    if (res.status === 400) {
      const body = (await res.json().catch(() => ({}))) as { fields?: Record<string, string> };
      return json(400, { ok: false, error: 'validation', fields: body.fields ?? {} });
    }
    if (!res.ok) {
      console.error(`[contact] webhook responded ${res.status}`);
      return json(502, { ok: false, error: 'upstream' });
    }
  } catch (err) {
    console.error('[contact] webhook request failed:', (err as Error).message);
    return json(502, { ok: false, error: 'upstream' });
  }

  return json(200, { ok: true });
}

/** Any other method → 405 */
export function GET(): Response {
  return new Response(JSON.stringify({ ok: false, error: 'method_not_allowed' }), {
    status: 405,
    headers: { 'Content-Type': 'application/json', Allow: 'POST' },
  });
}
