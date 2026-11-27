/** robots.txt, generated so the sitemap URL always matches the configured site URL. */
import type { APIRoute } from 'astro';
import { absoluteUrl } from '@/lib/url';

export const GET: APIRoute = ({ site }) =>
  new Response(`User-agent: *\nAllow: /\n\nSitemap: ${absoluteUrl('/sitemap-index.xml', site)}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
