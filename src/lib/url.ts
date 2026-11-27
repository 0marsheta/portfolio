/**
 * Prefix an internal path with the configured base path.
 * Needed for GitHub Pages, where the site lives at /portfolio/.
 *   withBase('/projects/x') → '/portfolio/projects/x' (Pages) or '/projects/x' (Vercel)
 */
export function withBase(path: string): string {
  if (/^(https?:|mailto:|tel:|#)/.test(path)) return path;
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

/** Absolute URL (for canonical, Open Graph, JSON-LD). */
export function absoluteUrl(path: string, site: URL | undefined): string {
  return new URL(withBase(path), site ?? 'http://localhost:4321').toString();
}
