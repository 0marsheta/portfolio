# Deploying omarsheta.com to Cloudflare (free plan)

The site runs as a **Cloudflare Worker with static assets**:
- Pages and files are served straight from Cloudflare's network.
- Only `POST /api/contact` runs code, and it forwards to the **unchanged** n8n Contact · Webhook.

**Status:** built and tested **locally**. **Nothing is deployed.** Steps marked 🔐 are account changes that **you** do or approve.

---

## 1. How it fits together

```
Visitor ─HTTPS─▶ omarsheta.com (Cloudflare)
                  ├─ pages, CSS, images, CV, workflow JSON ── static assets (free, unlimited, never run the Worker)
                  └─ POST /api/contact ── Worker (worker/index.ts → api/contact.ts)
                                           └─HTTPS + X-Webhook-Secret + salted IP hash─▶ n8n Contact · Webhook (unchanged)
www.omarsheta.com ─301─▶ omarsheta.com (Cloudflare redirect rule)
```

| Piece | File | Notes |
| --- | --- | --- |
| Worker | `worker/index.ts` | Routes `/api/contact` to the shared handler; visitor IP from **`CF-Connecting-IP`** (Cloudflare sets it; `X-Forwarded-For` could be spoofed there); drops a visitor-sent `X-Forwarded-Host`; security headers + `no-store` on API responses |
| Contact logic | `api/contact.ts` | **The same code** on every platform: validation, honeypot, same-origin check, 20 KB cap (enforced while streaming), rate limit, salted IP hash (Web Crypto, identical to before), `X-Webhook-Secret`, waits up to **25 s** for n8n (it saves to Sheets and emails before answering, ~15 s), a real timeout → `504 timeout`, n8n's 400/429 passed on |
| Config | `wrangler.jsonc` | `dist/` as assets; `drop-trailing-slash` (matches `trailingSlash: 'never'`); `404.html`; only `/api/*` runs the Worker; custom domain `omarsheta.com`; `workers.dev` and preview URLs **off**; telemetry off |
| Headers | `public/_headers` | Same as `vercel.json` (nosniff, referrer, frame, permissions, COOP) + HSTS; `/_astro/*` cached for a year (immutable) |
| Deploys | `.github/workflows/deploy-cloudflare.yml` | Push → tests → build → deploy → live check. Manual run with `rollback` = previous version. **Off** until `CF_DEPLOY_ENABLED=true` |
| Secrets | Cloudflare only | `CONTACT_WEBHOOK_URL`, `CONTACT_WEBHOOK_SECRET` as encrypted Worker secrets. Never in Git, GitHub or chat |

### Protections and where they live

| Protection | Where |
| --- | --- |
| Header Auth (`X-Webhook-Secret`) | Worker → n8n, unchanged. A request without the secret gets **403** from n8n |
| Field validation, honeypot, cross-site block, size limit | Worker (shared code) |
| Rate limit, quick layer: 5 per 10 min per IP | Worker memory. **Best-effort** on Cloudflare, because each Worker instance has its own memory and instances come and go |
| Rate limit, real layer: 3/email/h, 5/IP/h, 50/day total | **n8n Abuse Guard**, unchanged. It's keyed by the salted IP hash, so it works the same as before |
| Spam/HTML filter, 24 h dedupe | n8n Contact · Core, unchanged |
| Privacy: no raw IPs leave Cloudflare | Worker sends only the salted hash; no access logs with IPs are written by this code |

---

## 2. Before you start (5 min)

- **The contact secret.** You need the value of the n8n Header Auth credential "Portfolio webhook secret" (header `X-Webhook-Secret`).
  - If you don't have it anymore: create a new random secret, put it in that n8n credential, and use it below. Changing that credential only affects the portfolio webhooks (Contact · Webhook and the Store chat webhook, which is OFF).
  - Generate one in PowerShell: `-join ((48..57)+(65..90)+(97..122) | Get-Random -Count 48 | % {[char]$_})`
- **The webhook URL:** the Production URL of **[Portfolio] Contact · Webhook** (`https://<n8n-host>/webhook/portfolio-contact`).
- Make sure no DNS record exists yet for `omarsheta.com` (Cloudflare → omarsheta.com → DNS). The custom domain step creates it.

## 3. First deploy from your PC (15 min) 🔐

All commands run in PowerShell in the portfolio folder.

```powershell
cd $HOME\Documents\portfolio
```
```powershell
git pull; npm ci; npm run verify
```
1. **Log Wrangler in** (opens the browser; you approve access to your Cloudflare account):
   ```powershell
   npx wrangler login
   ```
2. **Deploy.** This creates the Worker and attaches `omarsheta.com`. Cloudflare creates the DNS record and the HTTPS certificate:
   ```powershell
   npx wrangler deploy
   ```
   Until step 3 is done, the form shows "isn't connected yet" with your email address. That's the intended fallback.
3. **Add the two secrets.** Each command asks you to type or paste the value; it's sent encrypted to Cloudflare and never shown again:
   ```powershell
   npx wrangler secret put CONTACT_WEBHOOK_URL
   ```
   ```powershell
   npx wrangler secret put CONTACT_WEBHOOK_SECRET
   ```
   Each `secret put` makes the secret live within seconds; no redeploy needed.
4. **Check** (a certificate can take a few minutes the first time):
   ```powershell
   curl.exe -s -o NUL -w "home %{http_code}`n" https://omarsheta.com/
   ```
   ```powershell
   curl.exe -s -o NUL -w "api %{http_code}`n" https://omarsheta.com/api/contact
   ```
   Expected: `home 200`, `api 405`.

## 4. www → omarsheta.com (5 min) 🔐

1. Cloudflare → omarsheta.com → **DNS → Add record**: type `AAAA`, name `www`, IPv6 `100::`, **Proxied (orange cloud)**.
   - `100::` is a placeholder address: Cloudflare answers the request itself, so no real server is needed.
2. **Rules → Redirect Rules → Create rule → template "Redirect from WWW to root"** (or by hand):
   - when the hostname equals `www.omarsheta.com`
   - redirect dynamically to `concat("https://omarsheta.com", http.request.uri.path)`, status **301**, preserve the query string
3. Check: `curl.exe -sI https://www.omarsheta.com/projects/ai-lead-management` → `301` with `location: https://omarsheta.com/projects/ai-lead-management`.

## 5. Real test message (5 min)

Open **https://omarsheta.com** on your phone and computer:
- [ ] home in dark and light themes, menu, each case study, CV download, workflow download
- [ ] **Contact form:** send a real message with your own email. Expect the success message, Gmail "New project inquiry: …", and a `Submissions` row with status `accepted`. This is the first live proof **with** the real secret
- [ ] Send 4 more quickly from the same email: the 4th is refused ("Too many messages"), from n8n's Abuse Guard

## 6. Automatic deploys from GitHub (10 min) 🔐

1. Cloudflare → **My Profile → API Tokens → Create Token → template "Edit Cloudflare Workers"**:
   - Account resources: **only your account**
   - Zone resources: **only omarsheta.com**
   - Optional: a TTL / expiry
   - Copy the token **once**, straight into GitHub (next step). Don't paste it anywhere else.
2. GitHub → `0marsheta/portfolio` → **Settings → Secrets and variables → Actions**:
   - Secret `CLOUDFLARE_API_TOKEN` = the token
   - Secret `CLOUDFLARE_ACCOUNT_ID` = your account ID (Cloudflare → Workers & Pages → right sidebar, or `npx wrangler whoami`)
   - Variable `CF_DEPLOY_ENABLED` = `true`
3. Optional: **Settings → Environments → production → Required reviewers: you**. Every deploy then waits for your click.
4. Push any commit (or Actions → *Deploy to Cloudflare* → Run workflow). Watch it pass `test` and `deploy`.
5. After that you can run `npx wrangler logout` on your PC: CI uses the scoped token.

---

## Rollback

| Situation | What to do |
| --- | --- |
| A deploy broke something | Actions → **Deploy to Cloudflare** → Run workflow → rollback = `previous` (~30 s, no rebuild) |
| Go back to a specific version | Cloudflare → Workers & Pages → omarsheta-portfolio → **Deployments** → pick a version → Deploy. Or run the workflow with its version ID |
| From your PC | `npx wrangler rollback` (previous) or `npx wrangler rollback <version-id>` |
| Contact form misbehaving | n8n → turn **[Portfolio] Contact · Webhook** off. The form shows the fallback with your email |
| Take the site offline | Cloudflare → the Worker → Settings → Domains → remove `omarsheta.com` |

Rolling back the Worker doesn't touch the secrets or n8n.

---

## Free-plan limits and other things to know

- **100,000 Worker requests per day**, resetting at midnight UTC. Only `/api/*` counts; pages and files are free and unlimited.
  - A flood on `/api/contact` could stop the form until midnight UTC. The site itself keeps working.
  - n8n's 50-per-day cap still protects your inbox and the Sheets quota.
- **10 ms CPU per request.** The handler uses well under that; waiting for n8n doesn't count.
- **Optional hardening (free):**
  - a WAF **rate limiting rule** on `/api/contact` (Security → WAF → Rate limiting rules; check what the free plan allows in your dashboard)
  - **Turnstile** on the form later (needs a small form + Worker change; no n8n change)
- **n8n stays on the instructor's VPS** (about one year). If it's unreachable, the form shows the fallback. Moving n8n later only means updating the `CONTACT_WEBHOOK_URL` secret.
- **Visitor data in n8n:** form contents are kept in n8n's execution history (14 days) and your Google Sheet. Remember the n8n server isn't yours.

## Local development and tests

```powershell
npm run dev              # site + contact API with hot reload (reads CONTACT_* from .env)
npm run test:worker      # 9 tests: Worker routing, CF-Connecting-IP, spoofed headers, secrets from env
npm run test:server      # 25 tests: shared contact logic (through the Node server)
npm run build; npx wrangler dev --var CONTACT_WEBHOOK_URL:http://127.0.0.1:5679/x --var CONTACT_WEBHOOK_SECRET:dummy
node worker/worker.e2e.mjs http://127.0.0.1:8787   # 15 end-to-end checks against wrangler dev (use a FAKE webhook)
```
`wrangler dev` can also read secrets from a `.dev.vars` file (git-ignored).
