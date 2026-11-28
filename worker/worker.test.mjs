/**
 * Unit tests for the Cloudflare Worker entry (worker/index.ts), run in plain Node (no wrangler).
 * n8n is replaced by a local fake webhook; static assets by a fake ASSETS binding.
 * Run: npm run test:worker
 */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import crypto from 'node:crypto';
import worker from './index.ts';
import { WEBHOOK_TIMEOUT_MS } from '../api/contact.ts';

const SECRET = 'worker-test-secret-not-real';
const calls = [];
let mode = 'ok';
let delayMs = 0;
const fakeN8n = http.createServer(async (req, res) => {
  let raw = '';
  for await (const c of req) raw += c;
  calls.push({ headers: req.headers, body: JSON.parse(raw || '{}') });
  if (req.headers['x-webhook-secret'] !== SECRET) return res.writeHead(403).end();
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs)); // simulate n8n saving + emailing before it answers
  res.writeHead(mode === 'limited' ? 429 : 200, { 'content-type': 'application/json' }).end('{"ok":true}');
});

let env;
const assetCalls = [];
before(async () => {
  await new Promise((r) => fakeN8n.listen(0, '127.0.0.1', r));
  env = {
    CONTACT_WEBHOOK_URL: `http://127.0.0.1:${fakeN8n.address().port}/webhook/portfolio-contact`,
    CONTACT_WEBHOOK_SECRET: SECRET,
    ASSETS: { fetch: async (req) => (assetCalls.push(new URL(req.url).pathname), new Response('asset')) },
  };
  // The Worker must read its settings from env, never from process.env.
  delete process.env.CONTACT_WEBHOOK_URL;
  delete process.env.CONTACT_WEBHOOK_SECRET;
});
after(() => fakeN8n.close());

let n = 0;
const freshIp = () => `203.0.113.${++n}`;
const form = (over = {}) => ({
  name: 'Worker Tester',
  email: `w${crypto.randomUUID().slice(0, 8)}@example.com`,
  budget: '1k-3k',
  description: 'Unit test of the Worker contact route.',
  website: '',
  ...over,
});
const call = (path, { method = 'POST', body, headers = {}, e = env } = {}) =>
  worker.fetch(
    new Request(`https://omarsheta.com${path}`, {
      method,
      headers: { 'content-type': 'application/json', origin: 'https://omarsheta.com', host: 'omarsheta.com', ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    e,
  );

test('valid message: secret sent, IP hash from CF-Connecting-IP, raw IP never sent', async () => {
  calls.length = 0;
  const ip = freshIp();
  const r = await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': '1.2.3.4' } });
  assert.equal(r.status, 200);
  assert.equal(r.headers.get('cache-control'), 'no-store');
  assert.equal(r.headers.get('strict-transport-security'), 'max-age=31536000');
  assert.equal(calls.length, 1);
  assert.equal(calls[0].headers['x-webhook-secret'], SECRET);
  const expected = crypto.createHash('sha256').update(`${SECRET}:${ip}`).digest('hex').slice(0, 24);
  assert.equal(calls[0].body.ipHash, expected);
  assert.doesNotMatch(JSON.stringify(calls[0].body), /203\.0\.113|1\.2\.3\.4/);
});

test('spoofed X-Forwarded-For cannot dodge the rate limit', async () => {
  const ip = freshIp();
  const statuses = [];
  for (let i = 0; i < 6; i++) {
    statuses.push((await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': ip, 'x-forwarded-for': `198.51.100.${i}` } })).status);
  }
  assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
});

test('different Cloudflare client IPs have separate limits', async () => {
  const r = await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': freshIp() } });
  assert.equal(r.status, 200);
});

test('cross-site Origin → 403, also with a spoofed X-Forwarded-Host', async () => {
  calls.length = 0;
  const h = { 'cf-connecting-ip': freshIp(), origin: 'https://evil.example' };
  assert.equal((await call('/api/contact', { body: form(), headers: h })).status, 403);
  assert.equal((await call('/api/contact', { body: form(), headers: { ...h, 'x-forwarded-host': 'evil.example' } })).status, 403);
  assert.equal(calls.length, 0);
});

test('honeypot → silent 200, nothing forwarded', async () => {
  calls.length = 0;
  const r = await call('/api/contact', { body: form({ website: 'x' }), headers: { 'cf-connecting-ip': freshIp() } });
  assert.equal(r.status, 200);
  assert.equal(calls.length, 0);
});

test('missing secrets → 503 not_configured', async () => {
  const e = { ...env, CONTACT_WEBHOOK_SECRET: undefined };
  const r = await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': freshIp() }, e });
  assert.equal(r.status, 503);
});

test("n8n's 429 is passed on", async () => {
  mode = 'limited';
  try {
    assert.equal((await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': freshIp() } })).status, 429);
  } finally {
    mode = 'ok';
  }
});

test('default n8n timeout leaves room for the measured ~15 s delivery time', () => {
  assert.ok(WEBHOOK_TIMEOUT_MS >= 20_000, `WEBHOOK_TIMEOUT_MS is ${WEBHOOK_TIMEOUT_MS}`);
});

test('slow n8n that answers within the limit → 200 success (the bug: this used to be a 502)', async () => {
  delayMs = 600;
  try {
    const e = { ...env, CONTACT_WEBHOOK_TIMEOUT_MS: '1500' };
    const r = await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': freshIp() }, e });
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  } finally {
    delayMs = 0;
  }
});

test('n8n slower than the limit → 504 "timeout" (not the generic upstream error)', async () => {
  delayMs = 800;
  try {
    const e = { ...env, CONTACT_WEBHOOK_TIMEOUT_MS: '200' };
    const r = await call('/api/contact', { body: form(), headers: { 'cf-connecting-ip': freshIp() }, e });
    assert.equal(r.status, 504);
    assert.deepEqual(await r.json(), { ok: false, error: 'timeout' });
  } finally {
    delayMs = 0;
  }
});

test('oversized body → 413 (streamed, no Content-Length needed)', async () => {
  const r = await call('/api/contact', { body: form({ description: 'x'.repeat(60_000) }), headers: { 'cf-connecting-ip': freshIp() } });
  assert.equal(r.status, 413);
});

test('GET /api/contact → 405; other /api/* → 404; pages go to static assets', async () => {
  assert.equal((await call('/api/contact', { method: 'GET' })).status, 405);
  assert.equal((await call('/api/nope', { method: 'GET' })).status, 404);
  assetCalls.length = 0;
  const r = await call('/projects/x', { method: 'GET' });
  assert.equal(await r.text(), 'asset');
  assert.deepEqual(assetCalls, ['/projects/x']);
});
