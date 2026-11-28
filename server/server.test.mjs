/**
 * Tests for the VPS server (static files + /api/contact through the real handler).
 * Run: npm run test:server   (no network: n8n is replaced by a local fake webhook)
 */
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createPortfolioServer, clientIp } from './server.mjs';

/* ---------- fixtures ---------- */

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'portfolio-server-test-'));
const dist = path.join(tmp, 'dist');
const put = (rel, content) => {
  fs.mkdirSync(path.dirname(path.join(dist, rel)), { recursive: true });
  fs.writeFileSync(path.join(dist, rel), content);
};
put('index.html', '<!doctype html><title>Home</title>');
put('404.html', '<!doctype html><title>Not found</title>');
put('projects/demo/index.html', '<!doctype html><title>Demo</title>');
put('_astro/app.abc123.css', 'body{}');
put('robots.txt', 'User-agent: *');
put('cv/Omar-Sheta-CV.pdf', '%PDF-1.4');
fs.writeFileSync(path.join(tmp, 'secret.txt'), 'TOP SECRET'); // outside dist/: must never be served

const SECRET = 'test-secret-not-real-0123456789';

/** Fake n8n webhook. `mode` decides how it answers. */
const upstream = { mode: 'ok', calls: /** @type {{headers: http.IncomingHttpHeaders, body: any}[]} */ ([]) };
const fakeN8n = http.createServer(async (req, res) => {
  let raw = '';
  for await (const c of req) raw += c;
  upstream.calls.push({ headers: req.headers, body: JSON.parse(raw || '{}') });
  if (req.headers['x-webhook-secret'] !== SECRET) return res.writeHead(403).end();
  const replies = {
    ok: [200, { ok: true }],
    limited: [429, { ok: false, error: 'rate_limited' }],
    invalid: [400, { ok: false, fields: { email: 'Bad email' } }],
    broken: [500, { error: 'boom' }],
  };
  const [status, body] = replies[/** @type {keyof typeof replies} */ (upstream.mode)];
  res.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
});

let port = 0;
let basePort = 0;
let untrustedPort = 0;
/** @type {http.Server[]} */
const servers = [];

before(async () => {
  await new Promise((r) => fakeN8n.listen(0, '127.0.0.1', r));
  process.env.CONTACT_WEBHOOK_URL = `http://127.0.0.1:${/** @type {any} */ (fakeN8n.address()).port}/webhook/portfolio-contact`;
  process.env.CONTACT_WEBHOOK_SECRET = SECRET;

  const start = async (opts) => {
    const { server } = await createPortfolioServer({ distDir: dist, release: 'test', ...opts });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    servers.push(server);
    return /** @type {any} */ (server.address()).port;
  };
  port = await start({ basePath: '/', trustProxy: 'private' });
  basePort = await start({ basePath: '/portfolio', trustProxy: 'private' });
  untrustedPort = await start({ basePath: '/', trustProxy: 'none' });
});

after(() => {
  for (const s of servers) s.close();
  fakeN8n.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});

/* ---------- helpers ---------- */

/** Raw HTTP request (fetch would normalise "..", which we want to send as-is). */
function request(p, { method = 'GET', path: reqPath = '/', headers = {}, body } = {}) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port: p, method, path: reqPath, headers }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: data }));
    });
    req.on('error', reject);
    if (body !== undefined) req.write(body);
    req.end();
  });
}

let ipCounter = 0;
const freshIp = () => `203.0.113.${++ipCounter}`; // TEST-NET-3, one per test so rate limits don't collide

const validForm = (over = {}) => ({
  name: 'Jane Tester',
  email: `jane${crypto.randomUUID().slice(0, 8)}@example.com`,
  company: 'Example Co',
  budget: '1k-3k',
  description: 'We need an n8n workflow that routes inbound leads to our CRM.',
  website: '',
  page: '/',
  ...over,
});

const post = (p, body, { ip = freshIp(), headers = {} } = {}) =>
  request(p, {
    method: 'POST',
    path: '/api/contact',
    headers: { 'content-type': 'application/json', host: 'omarsheta.example', origin: 'https://omarsheta.example', 'x-forwarded-for': ip, ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });

/* ---------- static site ---------- */

describe('static files', () => {
  test('home page with security headers', async () => {
    const r = await request(port, { path: '/' });
    assert.equal(r.status, 200);
    assert.match(r.body, /<title>Home/);
    assert.equal(r.headers['content-type'], 'text/html; charset=utf-8');
    assert.equal(r.headers['x-content-type-options'], 'nosniff');
    assert.equal(r.headers['x-frame-options'], 'SAMEORIGIN');
    assert.equal(r.headers['referrer-policy'], 'strict-origin-when-cross-origin');
    assert.match(r.headers['permissions-policy'], /camera=\(\)/);
    assert.equal(r.headers['cache-control'], 'public, max-age=0, must-revalidate');
  });

  test('clean URLs and redirects (trailingSlash: never)', async () => {
    assert.equal((await request(port, { path: '/projects/demo' })).status, 200);
    const slash = await request(port, { path: '/projects/demo/?ref=x' });
    assert.equal(slash.status, 308);
    assert.equal(slash.headers.location, '/projects/demo?ref=x');
    const idx = await request(port, { path: '/projects/demo/index.html' });
    assert.equal(idx.status, 308);
    assert.equal(idx.headers.location, '/projects/demo');
    assert.equal((await request(port, { path: '/index.html' })).headers.location, '/');
  });

  test('hashed assets are immutable; other files cached 1 h', async () => {
    const css = await request(port, { path: '/_astro/app.abc123.css' });
    assert.equal(css.status, 200);
    assert.equal(css.headers['content-type'], 'text/css; charset=utf-8');
    assert.equal(css.headers['cache-control'], 'public, max-age=31536000, immutable');
    const pdf = await request(port, { path: '/cv/Omar-Sheta-CV.pdf' });
    assert.equal(pdf.headers['content-type'], 'application/pdf');
    assert.equal(pdf.headers['cache-control'], 'public, max-age=3600');
  });

  test('unknown path → 404 page with status 404', async () => {
    const r = await request(port, { path: '/nope' });
    assert.equal(r.status, 404);
    assert.match(r.body, /Not found/);
    assert.equal(r.headers['cache-control'], 'no-store');
  });

  test('ETag → 304, HEAD has no body', async () => {
    const first = await request(port, { path: '/robots.txt' });
    const again = await request(port, { path: '/robots.txt', headers: { 'if-none-match': first.headers.etag } });
    assert.equal(again.status, 304);
    const head = await request(port, { method: 'HEAD', path: '/robots.txt' });
    assert.equal(head.status, 200);
    assert.equal(head.body, '');
  });

  test('path traversal never escapes dist/', async () => {
    for (const p of [
      '/../secret.txt',
      '/%2e%2e/secret.txt',
      '/%2e%2e%2fsecret.txt',
      '/projects/../../secret.txt',
      '/..%5csecret.txt',
      '/%5c..%5csecret.txt',
      '//etc/passwd',
      '/robots.txt%00.html',
    ]) {
      const r = await request(port, { path: p });
      assert.ok([400, 404].includes(r.status), `${p} → ${r.status}`);
      assert.doesNotMatch(r.body, /TOP SECRET/, p);
    }
    assert.equal((await request(port, { path: '/%E0%A4%A' })).status, 400); // malformed escape
  });

  test('non-GET methods on pages → 405', async () => {
    const r = await request(port, { method: 'POST', path: '/' });
    assert.equal(r.status, 405);
    assert.equal(r.headers.allow, 'GET, HEAD');
  });

  test('/healthz', async () => {
    const r = await request(port, { path: '/healthz' });
    assert.equal(r.status, 200);
    assert.deepEqual(JSON.parse(r.body), { ok: true, release: 'test' });
  });

  test('BASE_PATH sub-path hosting', async () => {
    assert.equal((await request(basePort, { path: '/portfolio' })).status, 200);
    assert.equal((await request(basePort, { path: '/portfolio/projects/demo' })).status, 200);
    assert.equal((await request(basePort, { path: '/portfolio/projects/demo/' })).headers.location, '/portfolio/projects/demo');
    assert.equal((await request(basePort, { path: '/portfolio/index.html' })).headers.location, '/portfolio');
    assert.equal((await request(basePort, { path: '/projects/demo' })).status, 404); // outside the base
    assert.equal((await post(basePort, validForm())).status, 404); // /api/contact lives under the base
    const r = await request(basePort, {
      method: 'POST',
      path: '/portfolio/api/contact',
      headers: { 'content-type': 'application/json', host: 'h.example', origin: 'https://h.example', 'x-forwarded-for': freshIp() },
      body: JSON.stringify(validForm()),
    });
    assert.equal(r.status, 200);
  });
});

/* ---------- contact API ---------- */

describe('/api/contact (real handler → fake n8n)', () => {
  test('valid message → 200; secret header sent; only a salted IP hash leaves the server', async () => {
    upstream.mode = 'ok';
    upstream.calls.length = 0;
    const ip = freshIp();
    const r = await post(port, validForm(), { ip });
    assert.equal(r.status, 200);
    assert.deepEqual(JSON.parse(r.body), { ok: true });
    assert.equal(r.headers['cache-control'], 'no-store');
    assert.equal(upstream.calls.length, 1);
    const { headers, body } = upstream.calls[0];
    assert.equal(headers['x-webhook-secret'], SECRET);
    const expected = crypto.createHash('sha256').update(`${SECRET}:${ip}`).digest('hex').slice(0, 24);
    assert.equal(body.ipHash, expected);
    assert.doesNotMatch(JSON.stringify(body), new RegExp(ip.replace(/\./g, '\\.')));
    assert.equal(body.budgetLabel, '$1,000 – $3,000');
    assert.equal(body.source, 'portfolio-contact-form');
    assert.equal('website' in body, false);
  });

  test('honeypot filled → fake success, nothing forwarded', async () => {
    upstream.calls.length = 0;
    const r = await post(port, validForm({ website: 'http://spam.example' }));
    assert.equal(r.status, 200);
    assert.equal(upstream.calls.length, 0);
  });

  test('cross-site Origin → 403, nothing forwarded', async () => {
    upstream.calls.length = 0;
    const r = await post(port, validForm(), { headers: { origin: 'https://evil.example' } });
    assert.equal(r.status, 403);
    assert.equal(upstream.calls.length, 0);
  });

  test('wrong content type → 415; bad JSON → 400', async () => {
    assert.equal((await post(port, 'name=x', { headers: { 'content-type': 'application/x-www-form-urlencoded' } })).status, 415);
    assert.equal((await post(port, '{not json')).status, 400);
    assert.equal((await post(port, '[1,2]')).status, 400);
  });

  test('invalid fields → 400 with field errors, nothing forwarded', async () => {
    upstream.calls.length = 0;
    const r = await post(port, validForm({ email: 'nope', budget: 'a-million', description: 'short' }));
    assert.equal(r.status, 400);
    const { fields } = JSON.parse(r.body);
    assert.ok(fields.email && fields.budget && fields.description);
    assert.equal(upstream.calls.length, 0);
  });

  test('oversized body → 413 (declared and streamed)', async () => {
    const big = JSON.stringify(validForm({ description: 'x'.repeat(40_000) }));
    assert.equal((await post(port, big)).status, 413);
    const mid = JSON.stringify(validForm({ description: 'x'.repeat(25_000) })); // under the stream cap, over the handler's
    assert.equal((await post(port, mid)).status, 413);
    // chunked (no Content-Length): cut while streaming
    const r = await new Promise((resolve) => {
      const req = http.request(
        { host: '127.0.0.1', port, method: 'POST', path: '/api/contact', headers: { 'content-type': 'application/json', 'x-forwarded-for': freshIp() } },
        (res) => {
          res.resume();
          resolve(res.statusCode);
        },
      );
      req.on('error', () => resolve('reset')); // the server may close the socket early: also fine
      req.write('x'.repeat(40_000));
      req.end();
    });
    assert.ok(r === 413 || r === 'reset', String(r));
  });

  test('6th message from one IP in 10 min → 429 (server-side limit)', async () => {
    upstream.mode = 'ok';
    const ip = freshIp();
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await post(port, validForm(), { ip })).status);
    assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
  });

  test("n8n's 429 and 400 are passed to the visitor; 5xx → 502", async () => {
    upstream.mode = 'limited';
    assert.equal((await post(port, validForm())).status, 429);
    upstream.mode = 'invalid';
    const bad = await post(port, validForm());
    assert.equal(bad.status, 400);
    assert.deepEqual(JSON.parse(bad.body).fields, { email: 'Bad email' });
    upstream.mode = 'broken';
    assert.equal((await post(port, validForm())).status, 502);
    upstream.mode = 'ok';
  });

  test('wrong secret on the server side → n8n refuses (403) → visitor sees 502', async () => {
    process.env.CONTACT_WEBHOOK_SECRET = 'wrong-secret';
    try {
      assert.equal((await post(port, validForm())).status, 502);
    } finally {
      process.env.CONTACT_WEBHOOK_SECRET = SECRET;
    }
  });

  test('n8n unreachable → 502', async () => {
    const saved = process.env.CONTACT_WEBHOOK_URL;
    process.env.CONTACT_WEBHOOK_URL = 'http://127.0.0.1:9/webhook/x'; // discard port: connection refused
    try {
      assert.equal((await post(port, validForm())).status, 502);
    } finally {
      process.env.CONTACT_WEBHOOK_URL = saved;
    }
  });

  test('not configured → 503', async () => {
    const saved = process.env.CONTACT_WEBHOOK_SECRET;
    delete process.env.CONTACT_WEBHOOK_SECRET;
    try {
      assert.equal((await post(port, validForm())).status, 503);
    } finally {
      process.env.CONTACT_WEBHOOK_SECRET = saved;
    }
  });

  test('GET → 405', async () => {
    const r = await request(port, { path: '/api/contact' });
    assert.equal(r.status, 405);
    assert.equal(r.headers.allow, 'POST');
  });

  test('spoofed X-Forwarded-For is ignored when the peer is not a trusted proxy', async () => {
    upstream.mode = 'ok';
    upstream.calls.length = 0;
    // 6 requests, each claiming a different IP: all count against the real peer (127.0.0.1)
    const statuses = [];
    for (let i = 0; i < 6; i++) statuses.push((await post(untrustedPort, validForm(), { ip: freshIp() })).status);
    assert.deepEqual(statuses, [200, 200, 200, 200, 200, 429]);
    const hashes = new Set(upstream.calls.map((c) => c.body.ipHash));
    assert.equal(hashes.size, 1);
  });
});

/* ---------- client IP logic ---------- */

describe('clientIp()', () => {
  test('trusted proxy: right-most untrusted hop', () => {
    assert.deepEqual(clientIp('172.18.0.1', '198.51.100.7', 'private'), { ip: '198.51.100.7', viaProxy: true });
    assert.equal(clientIp('172.18.0.1', '1.1.1.1, 198.51.100.7', 'private').ip, '198.51.100.7');
    assert.equal(clientIp('::ffff:127.0.0.1', '198.51.100.7, 10.0.0.2', 'private').ip, '198.51.100.7');
  });
  test('untrusted peer: header ignored', () => {
    assert.deepEqual(clientIp('198.51.100.9', '1.2.3.4', 'private'), { ip: '198.51.100.9', viaProxy: false });
    assert.equal(clientIp('127.0.0.1', '1.2.3.4', 'none').ip, '127.0.0.1');
    assert.equal(clientIp('172.18.0.1', '1.2.3.4', 'loopback').ip, '172.18.0.1');
  });
  test('garbage in the header stops the walk', () => {
    assert.equal(clientIp('172.18.0.1', '1.2.3.4, not-an-ip', 'private').ip, '172.18.0.1');
    assert.equal(clientIp('172.18.0.1', undefined, 'private').ip, '172.18.0.1');
  });
});
