/**
 * POST /api/contact: contact form endpoint.
 * =============================================================
 * The browser sends the form here; this function validates it, filters
 * spam, and forwards it to your n8n webhook. The webhook URL and secret
 * live ONLY in server-side environment variables, never in the browser.
 *
 * One copy of the logic (handleContact) runs everywhere; only the thin entry points differ
 * in where the settings and the visitor's IP come from:
 *   - Cloudflare Worker (production): worker/index.ts. Settings = Worker secrets,
 *     IP = CF-Connecting-IP (set by Cloudflare; X-Forwarded-For can be spoofed there).
 *   - `npm run dev`, VPS server (server/server.mjs) and Vercel: POST() below.
 *     Settings = process.env, IP = first X-Forwarded-For entry (the VPS server rewrites
 *     that header to one verified IP; Vercel overwrites it itself).
 * Only Web-standard APIs are used (fetch, Request, Web Crypto), so no Node compatibility layer is needed.
 *
 * Required settings (Cloudflare: Worker secrets; VPS: /opt/portfolio/portfolio.env; Vercel: Environment Variables):
 *   CONTACT_WEBHOOK_URL      n8n *production* webhook URL, e.g. https://you.app.n8n.cloud/webhook/portfolio-contact
 *   CONTACT_WEBHOOK_SECRET   long random string; n8n checks it via Header Auth (header: X-Webhook-Secret).
 *                            Also used as the salt for the IP hash sent to n8n (raw IPs never leave this function).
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
 *   504 { ok: false, error: 'timeout' }         n8n didn't answer in time (the message may still arrive)
 *   503 { ok: false, error: 'not_configured' }  env vars missing
 *
 * NOTE: the field rules below are mirrored in src/components/home/ContactForm.astro
 * for instant client-side feedback. The server is the source of truth.
 */

export type ContactEnv = {
  CONTACT_WEBHOOK_URL?: string;
  CONTACT_WEBHOOK_SECRET?: string;
  /** Optional override of how long to wait for n8n (ms). Default WEBHOOK_TIMEOUT_MS. */
  CONTACT_WEBHOOK_TIMEOUT_MS?: string;
};

/**
 * How long to wait for n8n. Contact · Core saves to Google Sheets and sends the Gmail
 * notification BEFORE it answers; measured 14.8–15.4 s on 2026-11-29. A shorter limit made
 * the visitor see an error although the message had been saved and emailed.
 */
export const WEBHOOK_TIMEOUT_MS = 25_000;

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

/** Read the body, but stop as soon as it exceeds `limit` bytes (no unbounded buffering). */
async function readCapped(request: Request, limit: number): Promise<string | null> {
  const declared = Number(request.headers.get('content-length') ?? 0);
  if (declared > limit) return null;
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** Salted SHA-256 of the IP, first 24 hex chars (identical to the former node:crypto version). */
async function hashIp(secret: string, ip: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${secret}:${ip}`));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('').slice(0, 24);
}

/** Node-style entry (npm run dev, VPS server, Vercel): settings from process.env, IP from X-Forwarded-For. */
export async function POST(request: Request): Promise<Response> {
  const ip = (request.headers.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || 'unknown';
  const env = (globalThis as { process?: { env: ContactEnv } }).process?.env ?? {};
  return handleContact(request, { env, clientIp: ip });
}

/**
 * The contact logic. `clientIp` must come from a source the platform guarantees
 * (it feeds the rate limit and the IP hash), never straight from a header the visitor controls.
 */
export async function handleContact(
  request: Request,
  { env, clientIp }: { env: ContactEnv; clientIp: string },
): Promise<Response> {
  if (!sameOrigin(request)) return json(403, { ok: false, error: 'forbidden' });

  if (!(request.headers.get('content-type') ?? '').includes('application/json'))
    return json(415, { ok: false, error: 'unsupported' });

  const raw = await readCapped(request, MAX_BODY_BYTES * 2);
  if (raw === null || raw.length > MAX_BODY_BYTES) return json(413, { ok: false, error: 'too_large' });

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

  const ip = clientIp.trim() || 'unknown';
  if (rateLimited(ip)) return json(429, { ok: false, error: 'rate_limited' });

  const { data, errors } = validate(body);
  if (Object.keys(errors).length) return json(400, { ok: false, error: 'validation', fields: errors });

  const webhookUrl = env.CONTACT_WEBHOOK_URL;
  const secret = env.CONTACT_WEBHOOK_SECRET;
  if (!webhookUrl || !secret) {
    console.error('[contact] CONTACT_WEBHOOK_URL or CONTACT_WEBHOOK_SECRET is not set');
    return json(503, { ok: false, error: 'not_configured' });
  }

  // Privacy: n8n only receives a salted hash of the IP (for per-IP rate limits), never the IP itself.
  const ipHash = ip === 'unknown' ? '' : await hashIp(secret, ip);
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
      signal: AbortSignal.timeout(Number(env.CONTACT_WEBHOOK_TIMEOUT_MS) || WEBHOOK_TIMEOUT_MS),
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
    const name = (err as Error).name;
    if (name === 'TimeoutError' || name === 'AbortError') {
      // n8n may still finish (save + email) after we stop waiting, so the visitor must not be
      // told it failed: the form asks them not to resend instead.
      console.error('[contact] webhook timed out');
      return json(504, { ok: false, error: 'timeout' });
    }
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
