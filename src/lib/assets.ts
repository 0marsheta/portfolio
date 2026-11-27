/**
 * Automatic asset detection
 * -------------------------
 * You never edit code to add a screenshot, video or download.
 * Drop a file with the right name in the right folder and the matching
 * section appears on the next build. If the file is missing, the section is hidden.
 *
 *   src/assets/projects/<slug>/cover.(png|jpg|webp)     → project card + case study header
 *   src/assets/projects/<slug>/workflow.(png|jpg|webp)  → zoomable n8n canvas screenshot
 *   src/assets/projects/<slug>/poster.(png|jpg|webp)    → video poster image
 *   src/assets/headshot.(jpg|jpeg|png|webp|avif)        → About section photo (any capitalization)
 *   public/workflows/<slug>.json                        → "Download workflow JSON" button
 *   public/videos/<slug>.vtt                            → optional captions for an mp4 demo
 *   public/cv/<any-name>.pdf                            → "Download CV" buttons (Omar-Sheta-CV.pdf preferred)
 */
import type { ImageMetadata } from 'astro';
import fs from 'node:fs';
import path from 'node:path';

const projectImages = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/projects/*/*.{png,jpg,jpeg,webp,avif}',
  { eager: true },
);

const rootImages = import.meta.glob<{ default: ImageMetadata }>(
  '/src/assets/*.{png,jpg,jpeg,webp,avif,PNG,JPG,JPEG,WEBP,AVIF}',
  { eager: true },
);

type ProjectImageName = 'cover' | 'workflow' | 'poster';

export function projectImage(slug: string, name: ProjectImageName): ImageMetadata | undefined {
  for (const [file, mod] of Object.entries(projectImages)) {
    const m = file.match(/\/projects\/([^/]+)\/([^/.]+)\.\w+$/);
    if (m && m[1] === slug && m[2] === name) return mod.default;
  }
  return undefined;
}

export function headshot(): ImageMetadata | undefined {
  for (const [file, mod] of Object.entries(rootImages)) {
    if (/\/headshot\.\w+$/i.test(file)) return mod.default;
  }
  return undefined;
}

/**
 * The resume PDF in public/cv/, if any.
 * Prefers the configured name (site.cvPath); otherwise uses the first PDF found,
 * so "Omar Sheta Resume.pdf" works too. Returns a URL-safe public path.
 */
export function cvFile(preferred = '/cv/Omar-Sheta-CV.pdf'): string | undefined {
  if (publicFileExists(preferred)) return preferred;
  const dir = path.join(process.cwd(), 'public', 'cv');
  if (!fs.existsSync(dir)) return undefined;
  const pdf = fs
    .readdirSync(dir)
    .filter((f) => f.toLowerCase().endsWith('.pdf'))
    .sort()[0];
  return pdf ? `/cv/${encodeURIComponent(pdf)}` : undefined;
}

/** True if a file exists in /public (checked at build time). */
export function publicFileExists(publicPath: string): boolean {
  return fs.existsSync(path.join(process.cwd(), 'public', publicPath));
}

/**
 * True if public/workflows/<slug>.json exists AND is a real export
 * (placeholder files have "meta": { "placeholder": true } and are ignored).
 */
export function workflowJsonAvailable(slug: string): boolean {
  const file = path.join(process.cwd(), 'public', 'workflows', `${slug}.json`);
  if (!fs.existsSync(file)) return false;
  try {
    const json = JSON.parse(fs.readFileSync(file, 'utf8'));
    return !json?.meta?.placeholder;
  } catch {
    return false;
  }
}
