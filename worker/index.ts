/**
 * Cloudflare Worker for omarsheta.com
 * ===================================
 * Static pages are served by Cloudflare straight from dist/ (wrangler.jsonc → assets) and never
 * reach this code: only /api/* runs the Worker ("run_worker_first"), so page views are free and
 * don't count against the Workers free-plan request limit.
 *
 * POST /api/contact → api/contact.ts (the same logic as on every other platform).
 * Settings: Worker secrets CONTACT_WEBHOOK_URL and CONTACT_WEBHOOK_SECRET (never in Git):
 *   npx wrangler secret put CONTACT_WEBHOOK_URL
 *   npx wrangler secret put CONTACT_WEBHOOK_SECRET
 * Locally, `wrangler dev` reads them from .dev.vars (git-ignored).
 */
import { handleContact, GET as methodNotAllowed, type ContactEnv } from '../api/contact.ts';

interface Env extends ContactEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

const SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Strict-Transport-Security': 'max-age=31536000',
};

function withSecurityHeaders(res: Response): Response {
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(SECURITY_HEADERS)) out.headers.set(k, v);
  out.headers.set('Cache-Control', 'no-store');
  return out;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === '/api/contact') {
      if (request.method !== 'POST') return withSecurityHeaders(methodNotAllowed());

      // The visitor's IP as seen by Cloudflare. Unlike X-Forwarded-For (to which Cloudflare
      // only appends), a visitor cannot set or spoof this header.
      const clientIp = request.headers.get('cf-connecting-ip') ?? '';

      // Cloudflare doesn't send X-Forwarded-Host; drop one supplied by the visitor so the
      // same-origin check always compares against the real Host.
      const headers = new Headers(request.headers);
      headers.delete('x-forwarded-host');
      const clean = new Request(request, { headers });

      try {
        const res = await handleContact(clean, {
          env: {
            CONTACT_WEBHOOK_URL: env.CONTACT_WEBHOOK_URL,
            CONTACT_WEBHOOK_SECRET: env.CONTACT_WEBHOOK_SECRET,
            CONTACT_WEBHOOK_TIMEOUT_MS: env.CONTACT_WEBHOOK_TIMEOUT_MS,
          },
          clientIp,
        });
        return withSecurityHeaders(res);
      } catch (err) {
        console.error('[contact] handler error:', (err as Error).message);
        return withSecurityHeaders(Response.json({ ok: false, error: 'upstream' }, { status: 502 }));
      }
    }

    if (pathname.startsWith('/api/')) {
      return withSecurityHeaders(Response.json({ ok: false, error: 'not_found' }, { status: 404 }));
    }

    // Anything else that reaches the Worker: hand it to the static assets.
    return env.ASSETS.fetch(request);
  },
};
