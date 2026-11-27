#!/usr/bin/env node
/**
 * Broken-link checker for the built site (dist/).
 * Checks every internal href/src (pages, assets, #anchors) in every HTML file.
 * External links are listed but not fetched (to keep it fast and offline).
 *
 *   npm run build && npm run check:links      (or: npm run verify)
 */
import fs from 'node:fs';
import path from 'node:path';

const DIST = path.resolve('dist');
const BASE = (process.env.BASE_PATH ?? '/').replace(/\/$/, '');

if (!fs.existsSync(DIST)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const htmlFiles = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith('.html')) htmlFiles.push(full);
  }
})(DIST);

const idsCache = new Map();
const idsOf = (file) => {
  if (!idsCache.has(file)) {
    const html = fs.readFileSync(file, 'utf8');
    idsCache.set(file, new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1])));
  }
  return idsCache.get(file);
};

/** Resolve a URL path to a file in dist (handles /dir → /dir/index.html and /page → /page.html) */
function resolveFile(urlPath) {
  let p = decodeURIComponent(urlPath);
  if (BASE && p.startsWith(BASE)) p = p.slice(BASE.length) || '/';
  const candidates = [path.join(DIST, p), path.join(DIST, p, 'index.html'), path.join(DIST, `${p}.html`)];
  return candidates.find((c) => fs.existsSync(c) && fs.statSync(c).isFile());
}

const broken = [];
const external = new Set();
let checked = 0;

for (const file of htmlFiles) {
  const html = fs.readFileSync(file, 'utf8');
  const pageUrl = '/' + path.relative(DIST, file).replace(/\\/g, '/').replace(/(index)?\.html$/, '');
  const refs = [...html.matchAll(/\s(?:href|src|srcset|poster)="([^"]+)"/g)].flatMap((m) =>
    m[0].includes('srcset') ? m[1].split(',').map((s) => s.trim().split(/\s+/)[0]) : [m[1]],
  );

  for (const ref of refs) {
    if (/^(mailto:|tel:|data:|javascript:)/.test(ref)) continue;
    if (/^https?:\/\//.test(ref)) {
      external.add(ref);
      continue;
    }
    checked++;
    const [pathPart, hash] = ref.split('#');
    const target = pathPart === '' ? file : resolveFile(pathPart.split('?')[0]);
    if (!target) {
      broken.push(`${pageUrl} → ${ref}  (file not found)`);
      continue;
    }
    if (hash && target.endsWith('.html') && !idsOf(target).has(hash)) {
      broken.push(`${pageUrl} → ${ref}  (missing #${hash})`);
    }
  }
}

console.log(`\n🔗 Checked ${checked} internal links across ${htmlFiles.length} pages.`);
console.log(`   ${external.size} external links (not fetched):`);
for (const u of [...external].sort()) console.log(`     ${u}`);

if (broken.length) {
  console.log(`\n✖ ${broken.length} broken link(s):`);
  for (const b of broken) console.log(`   ${b}`);
  process.exit(1);
}
console.log('\n✔ No broken internal links.\n');
