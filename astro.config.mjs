// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';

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
  process.env.SITE_URL ??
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
const BASE = process.env.BASE_PATH ?? '/';

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'never',
  output: 'static',
  integrations: [sitemap()],
  prefetch: { prefetchAll: false, defaultStrategy: 'hover' },
  vite: {
    plugins: [tailwindcss()],
  },
});
