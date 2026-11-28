/**
 * End-to-end check of the Cloudflare Worker running locally under `wrangler dev`.
 * Needs: a site build (npm run build), a fake or test webhook, and wrangler dev, e.g.
 *   npx wrangler dev --port 8787 --var CONTACT_WEBHOOK_URL:http://127.0.0.1:5679/webhook/x --var CONTACT_WEBHOOK_SECRET:dummy
 *   node worker/worker.e2e.mjs http://127.0.0.1:8787
 * Never point it at the real n8n webhook: it sends test submissions.
 */
import assert from 'node:assert/strict';

const BASE = (process.argv[2] ?? 'http://127.0.0.1:8787').replace(/\/$/, '');
const host = new URL(BASE).host;
let passed = 0;
const failures = [];

async function check(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  ok   ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL ${name}: ${err.message}`);
  }
}

const get = (p, init = {}) => fetch(BASE + p, { redirect: 'manual', ...init });
const form = (over = {}) => ({
  name: 'Local Tester',
  email: `t${Math.random().toString(36).slice(2, 8)}@example.com`,
  budget: 'not-sure',
  description: 'End-to-end test of the Cloudflare Worker contact route.',
  website: '',
  page: '/',
  ...over,
});
const post = (body, headers = {}) =>
  fetch(BASE + '/api/contact', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: BASE, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

console.log(`Worker e2e against ${BASE}`);

await check('home page + security headers from _headers', async () => {
  const r = await get('/');
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(r.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.match(r.headers.get('permissions-policy') ?? '', /camera=\(\)/);
  assert.match(await r.text(), /Omar Sheta/);
});

await check('clean URL served without trailing slash', async () => {
  assert.equal((await get('/projects/ai-lead-management')).status, 200);
});

await check('trailing slash and index.html redirect to the clean URL', async () => {
  for (const p of ['/projects/ai-lead-management/', '/projects/ai-lead-management/index.html']) {
    const r = await get(p);
    assert.ok([301, 307, 308].includes(r.status), `${p} → ${r.status}`);
    assert.equal(new URL(r.headers.get('location'), BASE).pathname, '/projects/ai-lead-management');
  }
});

await check('unknown page → 404 page with status 404', async () => {
  const r = await get('/does-not-exist');
  assert.equal(r.status, 404);
  assert.match(await r.text(), /<html/i);
});

await check('hashed assets are immutable', async () => {
  const html = await (await get('/')).text();
  const asset = html.match(/\/_astro\/[^"']+\.(css|js)/)?.[0];
  assert.ok(asset, 'no /_astro asset referenced');
  const r = await get(asset);
  assert.equal(r.status, 200);
  assert.match(r.headers.get('cache-control') ?? '', /immutable/);
});

await check('_headers file itself is not served as a page', async () => {
  const r = await get('/_headers');
  assert.notEqual(r.status, 200);
});

await check('CV, OG image, sitemap, robots, workflow download', async () => {
  for (const p of ['/cv/Omar-Sheta-CV.pdf', '/og/ai-lead-management.png', '/sitemap-index.xml', '/robots.txt', '/workflows/ai-lead-management.json']) {
    assert.equal((await get(p)).status, 200, p);
  }
});

await check('GET /api/contact → 405; unknown /api/* → 404', async () => {
  const r = await get('/api/contact');
  assert.equal(r.status, 405);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal((await get('/api/whatever')).status, 404);
});

await check('valid message → 200 (forwarded with the secret)', async () => {
  const r = await post(form());
  assert.equal(r.status, 200, await r.text());
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});

await check('cross-site Origin → 403', async () => {
  assert.equal((await post(form(), { origin: 'https://evil.example' })).status, 403);
});

await check('spoofed X-Forwarded-Host does not bypass the origin check', async () => {
  const r = await post(form(), { origin: 'https://evil.example', 'x-forwarded-host': 'evil.example' });
  assert.equal(r.status, 403);
});

await check('honeypot → silent 200', async () => {
  assert.equal((await post(form({ website: 'http://spam.example' }))).status, 200);
});

await check('invalid fields → 400 with field errors', async () => {
  const r = await post(form({ email: 'bad', description: 'short' }));
  assert.equal(r.status, 400);
  const { fields } = await r.json();
  assert.ok(fields.email && fields.description);
});

await check('wrong content type → 415; oversized → 413', async () => {
  assert.equal((await post('a=b', { 'content-type': 'application/x-www-form-urlencoded' })).status, 415);
  assert.equal((await post(form({ description: 'x'.repeat(50_000) }))).status, 413);
});

await check('rate limit counts the Cloudflare client IP, not a spoofed X-Forwarded-For', async () => {
  // Earlier valid posts in this run already used some of the 5-per-10-min budget for this client.
  const statuses = [];
  for (let i = 0; i < 6; i++) statuses.push((await post(form(), { 'x-forwarded-for': `198.51.100.${i + 1}` })).status);
  assert.ok(statuses.includes(429), `no 429 in ${statuses.join(',')}`);
});

console.log(`\nWorker e2e: ${passed} passed, ${failures.length} failed (host ${host})`);
process.exit(failures.length ? 1 : 0);
