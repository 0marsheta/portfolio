#!/usr/bin/env node
/**
 * Builds the CV PDFs from scripts/cv/cv-content.mjs with headless Chrome.
 *
 *   node scripts/cv/build-cv.mjs
 *     → public/cv/Omar-Sheta-CV.pdf        (PUBLIC: no phone number; served on the site)
 *     → private/Omar-Sheta-CV-private.pdf  (PRIVATE: with phone; git-ignored, for direct applications)
 *
 * Private data: private/cv.local.json  { "phone": "+20 …" }  (git-ignored)
 * Portfolio link: set PORTFOLIO_URL=https://… once the site is deployed, then rebuild.
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { CV } from './cv-content.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const PRIVATE_DIR = path.join(ROOT, 'private');
const privateData = fs.existsSync(path.join(PRIVATE_DIR, 'cv.local.json')) ? JSON.parse(fs.readFileSync(path.join(PRIVATE_DIR, 'cv.local.json'), 'utf8')) : {};
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome'].find((p) => fs.existsSync(p));
if (!CHROME) throw new Error('Chrome or Edge not found');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function html({ phone }) {
  const links = [...CV.links, ...(process.env.PORTFOLIO_URL ? [{ label: process.env.PORTFOLIO_URL.replace(/^https?:\/\//, ''), href: process.env.PORTFOLIO_URL }] : [])];
  const contact = [esc(CV.location), phone ? esc(phone) : null, `<a href="mailto:${CV.email}">${esc(CV.email)}</a>`].filter(Boolean).join(' <span class="sep">|</span> ');
  const linkLine = links.map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join(' <span class="sep">|</span> ');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${esc(CV.name)} - CV</title>
<style>
  @page { size: A4; margin: 13mm 16mm 11mm; }
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; color: #26333d; font-size: 9.4pt; line-height: 1.38; margin: 0; }
  a { color: inherit; text-decoration: none; }
  h1 { font-size: 24pt; color: #18354b; margin: 0 0 2pt; letter-spacing: -0.2pt; }
  .title { font-size: 11.5pt; color: #18354b; margin: 0 0 6pt; }
  .contact { font-size: 9.2pt; margin: 0; }
  .sep { color: #9aa7b1; padding: 0 2pt; }
  h2 { font-size: 11pt; color: #18354b; text-transform: uppercase; letter-spacing: 0.4pt; margin: 9pt 0 4pt; padding-bottom: 2.5pt; border-bottom: 1px solid #c9d3db; }
  p { margin: 0 0 4pt; }
  .skill { margin: 0 0 2.5pt; }
  .skill b { color: #18354b; }
  .intro { color: #5b6b77; font-style: italic; margin-bottom: 6pt; }
  .proj { margin: 0 0 5pt; break-inside: avoid; }
  .proj-head { display: flex; justify-content: space-between; gap: 8pt; }
  .proj-head b { color: #18354b; font-size: 10pt; }
  .stack { color: #5b6b77; font-size: 8.8pt; white-space: nowrap; }
  ul { margin: 2pt 0 0; padding-left: 12pt; }
  li { margin: 0 0 1.5pt; }
</style></head><body>
  <h1>${esc(CV.name)}</h1>
  <p class="title">${esc(CV.title)}</p>
  <p class="contact">${contact}</p>
  <p class="contact">${linkLine}</p>

  <h2>Professional Summary</h2>
  <p>${esc(CV.summary)}</p>

  <h2>Technical Skills</h2>
  ${CV.skills.map(([k, v]) => `<p class="skill"><b>${esc(k)}:</b> ${esc(v)}</p>`).join('\n  ')}

  <h2>Projects</h2>
  <p class="intro">${esc(CV.projectsIntro)}</p>
  ${CV.projects
    .map(
      (p) => `<div class="proj"><div class="proj-head"><b>${esc(p.name)}</b><span class="stack">${esc(p.stack)}</span></div>
    <ul>${p.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul></div>`,
    )
    .join('\n  ')}

  <h2>Education</h2>
  <p><b style="color:#18354b">${esc(CV.education.school)}</b>: ${esc(CV.education.degree)} <span class="sep">|</span> ${esc(CV.education.grad)}</p>

  <h2>Languages</h2>
  <p>${esc(CV.languages)}</p>
</body></html>`;
}

function render(htmlText, outFile) {
  const tmp = path.join(os.tmpdir(), `cv-${process.pid}-${Math.random().toString(36).slice(2)}.html`);
  fs.writeFileSync(tmp, htmlText);
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-pdf-header-footer', `--print-to-pdf=${outFile}`, pathToFileURL(tmp).href], { stdio: 'ignore' });
  fs.unlinkSync(tmp);
  console.log('✔', path.relative(ROOT, outFile));
}

render(html({ phone: null }), path.join(ROOT, 'public', 'cv', 'Omar-Sheta-CV.pdf'));
if (privateData.phone) render(html({ phone: privateData.phone }), path.join(PRIVATE_DIR, 'Omar-Sheta-CV-private.pdf'));
else console.log('ℹ private/cv.local.json has no phone, so the private version was skipped');
