/**
 * Portfolio server for the VPS (Docker)
 * =====================================
 * One small, dependency-free Node process that:
 *   1. serves the static Astro build (dist/) with the same headers as vercel.json
 *   2. runs POST /api/contact with the SAME handler as Vercel (../api/contact.ts)
 *   3. answers GET /healthz for Docker and the deploy script
 *
 * It runs behind Caddy (HTTPS, compression). Configuration via environment:
 *   PORT                    default 8080
 *   HOST                    default 0.0.0.0 (inside the container; Docker publishes it on 127.0.0.1 only)
 *   BASE_PATH               default "/" (must match the BASE_PATH the site was built with)
 *   TRUST_PROXY             "private" (default): trust X-Forwarded-For only from loopback/private
 *                           addresses (Caddy via Docker); "loopback"; or "none" (ignore it)
 *   RELEASE                 git commit of this build (shown by /healthz; set by the Dockerfile)
 *   CONTACT_WEBHOOK_URL     } read by api/contact.ts at request time
 *   CONTACT_WEBHOOK_SECRET  }
 *
 * Security notes:
 *   - Only files that exist in dist/ at startup are served (an in-memory index). A request path is
 *     never joined onto the filesystem, so path traversal is impossible by construction.
 *   - X-Forwarded-For is rewritten to ONE verified client IP before the contact handler sees it,
 *     so a visitor can't spoof their IP to dodge the rate limit or poison the IP hash.
 *   - Request bodies are capped while streaming; slow or huge requests time out.
 *   - Logs never contain IPs, form data or secrets.
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import net from 'node:net';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAX_BODY_BYTES = 32 * 1024; // the handler itself rejects > 20,000 chars with a JSON 413

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.avif': 'image/avif',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.pdf': 'application/pdf',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
};

/* ------------------------------------------------------------------ */
/* Static file index                                                   */
/* ------------------------------------------------------------------ */

/**
 * Walk dist/ once and map every public URL path to its file.
 * HTML pages get clean URLs: dist/projects/x/index.html → /projects/x, dist/404.html → /404.
 * @param {string} root
 */
export function buildIndex(root) {
  /** @type {Map<string, {file: string, size: number, etag: string, mtime: string, type: string}>} */
  const files = new Map();
  /** @type {Map<string, string>} non-canonical path → canonical path (308 redirect) */
  const redirects = new Map();

  /** @param {string} dir */
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const abs = path.join(dir, entry.name);
      if (entry.isSymbolicLink()) continue; // never follow links out of dist/
      if (entry.isDirectory()) {
        walk(abs);
        continue;
      }
      if (!entry.isFile()) continue;
      if (dir === root && ['_headers', '_redirects', '.assetsignore'].includes(entry.name)) continue; // Cloudflare config, not content
      const rel = '/' + path.relative(root, abs).split(path.sep).join('/');
      const stat = fs.statSync(abs);
      const ext = path.extname(abs).toLowerCase();
      const hash = crypto.createHash('sha1').update(fs.readFileSync(abs)).digest('base64url').slice(0, 16);
      const meta = {
        file: abs,
        size: stat.size,
        etag: `"${hash}"`,
        mtime: stat.mtime.toUTCString(),
        type: TYPES[/** @type {keyof typeof TYPES} */ (ext)] ?? 'application/octet-stream',
      };

      if (ext === '.html') {
        let route = rel.endsWith('/index.html') ? rel.slice(0, -'/index.html'.length) : rel.slice(0, -'.html'.length);
        if (route === '') route = '/';
        files.set(route, meta);
        redirects.set(rel, route); // /x/index.html or /x.html → /x
      } else {
        files.set(rel, meta);
      }
    }
  };
  walk(root);
  return { files, redirects };
}

/* ------------------------------------------------------------------ */
/* Client IP (trusted proxy)                                           */
/* ------------------------------------------------------------------ */

/** @param {string | undefined} ip */
const normalizeIp = (ip) => (ip ?? '').trim().replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/i, '');

/** @param {string} ip */
function isLoopback(ip) {
  return ip === '::1' || ip.startsWith('127.');
}

/** @param {string} ip */
function isPrivate(ip) {
  if (isLoopback(ip)) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
  }
  if (net.isIPv6(ip)) return /^(fc|fd|fe8|fe9|fea|feb)/i.test(ip);
  return false;
}

/**
 * The visitor's IP. X-Forwarded-For is only believed when the TCP peer is a trusted proxy
 * (Caddy). Caddy replaces any X-Forwarded-For sent by the visitor, so the right-most
 * untrusted entry is the real client.
 * @param {string | undefined} remoteAddress
 * @param {string | string[] | undefined} xff
 * @param {'private' | 'loopback' | 'none'} trust
 */
export function clientIp(remoteAddress, xff, trust) {
  const remote = normalizeIp(remoteAddress);
  const trusted = trust === 'private' ? isPrivate : trust === 'loopback' ? isLoopback : () => false;
  if (!remote || !trusted(remote)) return { ip: remote || 'unknown', viaProxy: false };

  const hops = (Array.isArray(xff) ? xff.join(',') : (xff ?? '')).split(',').map(normalizeIp).filter(Boolean);
  for (let i = hops.length - 1; i >= 0; i--) {
    if (!net.isIP(hops[i])) return { ip: remote, viaProxy: true }; // garbage → fall back to the proxy's address
    if (!trusted(hops[i])) return { ip: hops[i], viaProxy: true };
  }
  return { ip: hops[0] ?? remote, viaProxy: true }; // every hop private (e.g. a LAN test client)
}

/* ------------------------------------------------------------------ */
/* Server                                                              */
/* ------------------------------------------------------------------ */

/**
 * @param {{
 *   distDir?: string,
 *   basePath?: string,
 *   trustProxy?: 'private' | 'loopback' | 'none',
 *   release?: string,
 *   handler?: { POST: (r: Request) => Promise<Response>, GET: () => Response },
 * }} [options]
 */
export async function createPortfolioServer(options = {}) {
  const distDir = path.resolve(options.distDir ?? process.env.DIST_DIR ?? path.join(HERE, '..', 'dist'));
  const base = ('/' + (options.basePath ?? process.env.BASE_PATH ?? '/')).replace(/\/+/g, '/').replace(/\/$/, '');
  const trust = options.trustProxy ?? /** @type {any} */ (process.env.TRUST_PROXY ?? 'private');
  if (!['private', 'loopback', 'none'].includes(trust)) throw new Error(`TRUST_PROXY must be private, loopback or none`);
  const release = options.release ?? process.env.RELEASE ?? 'dev';
  const handler = options.handler ?? (await import(pathToFileURL(path.join(HERE, '..', 'api', 'contact.ts')).href));

  if (!fs.existsSync(path.join(distDir, 'index.html'))) throw new Error(`No site build found in ${distDir} (run npm run build)`);
  const { files, redirects } = buildIndex(distDir);
  const notFound = files.get('/404');

  /**
   * @param {http.ServerResponse} res
   * @param {number} status
   * @param {Record<string, string | number>} [headers]
   * @param {string | Buffer} [body]
   */
  const send = (res, status, headers = {}, body = '') => {
    res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
    res.end(body);
  };

  /**
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   * @param {string} route
   */
  const serveStatic = (req, res, route) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      return send(res, 405, { Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' }, 'Method Not Allowed');
    }

    const target = redirects.get(route) ?? (route.length > 1 && route.endsWith('/') ? route.replace(/\/+$/, '') : null);
    if (target !== null && target !== route && files.has(target)) {
      const url = req.url ?? '';
      const query = url.includes('?') ? url.slice(url.indexOf('?')) : '';
      const location = target === '/' ? base || '/' : base + target;
      return send(res, 308, { Location: location + query });
    }

    const meta = files.get(route);
    const isHtml = meta?.type.startsWith('text/html');
    const entry = meta ?? notFound;
    if (!entry) return send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not Found');

    const status = meta ? 200 : 404;
    const cache = !meta
      ? 'no-store'
      : route.startsWith('/_astro/')
        ? 'public, max-age=31536000, immutable'
        : isHtml
          ? 'public, max-age=0, must-revalidate'
          : 'public, max-age=3600';
    const headers = {
      'Content-Type': entry.type,
      'Content-Length': entry.size,
      'Cache-Control': cache,
      ETag: entry.etag,
      'Last-Modified': entry.mtime,
    };

    if (status === 200 && req.headers['if-none-match'] === entry.etag) {
      res.writeHead(304, { ...SECURITY_HEADERS, ETag: entry.etag, 'Cache-Control': cache });
      return res.end();
    }
    res.writeHead(status, { ...SECURITY_HEADERS, ...headers });
    if (req.method === 'HEAD') return res.end();
    fs.createReadStream(entry.file)
      .on('error', () => res.destroy())
      .pipe(res);
  };

  /**
   * @param {http.IncomingMessage} req
   * @param {http.ServerResponse} res
   */
  const serveContact = async (req, res) => {
    const started = Date.now();
    const method = req.method ?? 'GET';
    /** @type {Response} */
    let response;

    if (method !== 'POST') {
      response = handler.GET();
    } else {
      const declared = Number(req.headers['content-length'] ?? 0);
      if (declared > MAX_BODY_BYTES) {
        response = Response.json({ ok: false, error: 'too_large' }, { status: 413 });
        res.setHeader('Connection', 'close');
      } else {
        /** @type {Buffer[]} */
        const chunks = [];
        let size = 0;
        let tooLarge = false;
        for await (const chunk of req) {
          size += chunk.length;
          if (size > MAX_BODY_BYTES) {
            tooLarge = true;
            break;
          }
          chunks.push(chunk);
        }
        if (tooLarge) {
          response = Response.json({ ok: false, error: 'too_large' }, { status: 413 });
          res.setHeader('Connection', 'close');
        } else {
          const { ip, viaProxy } = clientIp(req.socket.remoteAddress, req.headers['x-forwarded-for'], trust);
          const headers = new Headers();
          for (const [k, v] of Object.entries(req.headers)) {
            if (v === undefined || k.startsWith(':')) continue;
            if (['x-forwarded-for', 'x-forwarded-host', 'connection', 'keep-alive', 'transfer-encoding'].includes(k)) continue;
            headers.set(k, Array.isArray(v) ? v.join(', ') : v);
          }
          headers.set('x-forwarded-for', ip);
          const fwdHost = req.headers['x-forwarded-host'];
          if (viaProxy && typeof fwdHost === 'string') headers.set('x-forwarded-host', fwdHost);

          try {
            response = await handler.POST(
              new Request('http://portfolio.internal/api/contact', { method: 'POST', headers, body: Buffer.concat(chunks) }),
            );
          } catch (err) {
            console.error('[contact] handler error:', /** @type {Error} */ (err).message);
            response = Response.json({ ok: false, error: 'upstream' }, { status: 502 });
          }
        }
      }
    }

    const out = Buffer.from(await response.arrayBuffer());
    /** @type {Record<string, string>} */
    const headers = {};
    response.headers.forEach((value, key) => (headers[key] = value));
    headers['cache-control'] = 'no-store';
    send(res, response.status, headers, out);
    console.log(`[contact] ${method} ${response.status} ${Date.now() - started}ms`);
  };

  const server = http.createServer(async (req, res) => {
    try {
      const rawPath = (req.url ?? '/').split('?')[0];
      if (!rawPath.startsWith('/')) return send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad Request');

      if (rawPath === '/healthz') {
        return send(res, 200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }, JSON.stringify({ ok: true, release }));
      }

      let decoded;
      try {
        decoded = decodeURIComponent(rawPath);
      } catch {
        return send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad Request');
      }
      if (decoded.includes('\0') || decoded.includes('\\')) {
        return send(res, 400, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Bad Request');
      }

      // Strip the base path (sub-path hosting). Anything outside it is not ours.
      let route = decoded;
      if (base) {
        if (route === base) route = '/';
        else if (route.startsWith(base + '/')) route = route.slice(base.length);
        else return send(res, 404, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Not Found');
      }

      if (route === '/api/contact') return await serveContact(req, res);
      return serveStatic(req, res, route);
    } catch (err) {
      console.error('[server] error:', /** @type {Error} */ (err).message);
      if (!res.headersSent) send(res, 500, { 'Content-Type': 'text/plain; charset=utf-8' }, 'Internal Server Error');
      else res.destroy();
    }
  });

  // Slow-client protection. Must exceed the contact handler's n8n timeout (WEBHOOK_TIMEOUT_MS, 25 s).
  server.requestTimeout = 35_000;
  server.headersTimeout = 10_000;
  server.keepAliveTimeout = 5_000;
  server.maxHeadersCount = 100;

  return { server, files, base };
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  const port = Number(process.env.PORT ?? 8080);
  const host = process.env.HOST ?? '0.0.0.0';
  const { server, files, base } = await createPortfolioServer();
  const configured = Boolean(process.env.CONTACT_WEBHOOK_URL && process.env.CONTACT_WEBHOOK_SECRET);
  server.listen(port, host, () => {
    console.log(
      `[server] release ${process.env.RELEASE ?? 'dev'} · ${files.size} routes · base "${base || '/'}" · ` +
        `trust proxy: ${process.env.TRUST_PROXY ?? 'private'} · contact form ${configured ? 'configured' : 'NOT configured'} · :${port}`,
    );
  });

  const shutdown = () => {
    console.log('[server] shutting down');
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 8_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}
