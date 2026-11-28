// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import { loadEnv } from 'vite';

/**
 * SITE URL
 * --------
 * Used for canonical links, Open Graph tags and the sitemap.
 * Priority:
 *   1. SITE_URL env var            (set this when you buy a custom domain)
 *   2. Vercel's production domain  (set automatically by Vercel)
 *   3. Fallback below              (change it to your real *.vercel.app address)
 */
const SITE =
  process.env.SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : 'https://omar-sheta.vercel.app');

/**
 * BASE PATH
 * ---------
 * "/" on Vercel or a custom domain.
 * "/portfolio" on GitHub Pages (https://<user>.github.io/portfolio/).
 * The GitHub Pages workflow sets this for you via the BASE_PATH env var.
 */
const BASE = process.env.BASE_PATH || '/';

/**
 * DEV-ONLY CONTACT API
 * --------------------
 * On Vercel, api/contact.ts runs as a serverless function automatically.
 * This plugin serves the SAME handler during `npm run dev`, so the contact
 * form works locally too. It reads CONTACT_* variables from your .env file.
 * It is not part of the production build.
 * @returns {import('vite').Plugin}
 */
function contactApiDev() {
  return {
    name: 'contact-api-dev',
    apply: 'serve',
    configureServer(server) {
      const env = loadEnv('development', process.cwd(), 'CONTACT_');
      for (const [k, v] of Object.entries(env)) process.env[k] ??= v;

      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0];
        if (!path.endsWith('/api/contact')) return next();
        try {
          const mod = await server.ssrLoadModule('/api/contact.ts');
          const chunks = [];
          for await (const chunk of req) chunks.push(chunk);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (v !== undefined) headers.set(k, Array.isArray(v) ? v.join(', ') : v);
          }
          const method = req.method ?? 'GET';
          const request = new Request(`http://${req.headers.host}${req.url}`, {
            method,
            headers,
            body: ['GET', 'HEAD'].includes(method) ? undefined : Buffer.concat(chunks),
          });
          const handler = method === 'POST' ? mod.POST : mod.GET;
          /** @type {Response} */
          const response = await handler(request);
          res.statusCode = response.status;
          response.headers.forEach((/** @type {string} */ value, /** @type {string} */ key) => res.setHeader(key, value));
          res.end(Buffer.from(await response.arrayBuffer()));
        } catch (err) {
          next(err);
        }
      });
    },
  };
}

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'never',
  output: 'static',
  integrations: [sitemap()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: {
    plugins: [tailwindcss(), contactApiDev()],
  },
});
