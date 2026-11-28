# Production-readiness & security checklist

Do this **before** deploying the portfolio and **before** turning on any live n8n trigger.

> **Hosting decision (2026-11-29): Cloudflare** (Worker + static assets) on **omarsheta.com**. Section **C-CF** replaces the Vercel steps in C and D. Guide: [DEPLOY-CLOUDFLARE.md](DEPLOY-CLOUDFLARE.md). The VPS section (C-VPS) is paused: that server isn't yours.

- **✅** = verified by an automated or manual check on 2026-11-28 (how it was checked is noted)
- **⬜** = still to do (mostly steps only you can do: accounts, keys, decisions)

Work top to bottom. Sections A–D are needed for the **portfolio launch**; E–G are needed before **any live workflow** is switched on.

---

## A. Accuracy: no exaggeration, no fake clients

| Claim (site + CV) | Evidence | Status |
| --- | --- | --- |
| Three projects "designed, built and tested" | Running on your n8n 2.48.7; 25 + 14 + 14 automated checks passed; real approval email clicked | ✅ |
| Labeled as **personal projects** tested with **sample data** | Work section intro + CV "Projects" intro say so explicitly | ✅ |
| E-commerce uses a **demo store**, not a real shop | Case study + README + CV say "demo store" | ✅ |
| HubSpot: "provider prepared", **not** claimed as tested | Case study says "ready to switch on once a HubSpot account is connected" | ✅ |
| No WhatsApp claims (never built) | `grep` of built site: 0 matches | ✅ |
| No invented metrics, clients or testimonials | `metric:` blocks commented out; only test counts quoted, and those are real | ✅ |
| Title consistent: "AI Automation **Developer**" (site, CV, n8n signatures) | `grep` across both repos: no "Automation Engineer" left | ✅ |
| "Open to US & international clients" (not "works with") | Hero updated | ✅ |
| ⬜ **You** can explain every node in the three Core workflows in an interview | Open each Core workflow in n8n and walk through it once; the case study "Key nodes & logic" is your script | ⬜ |
| ⬜ Read the 3 case studies + CV once in your own voice | | ⬜ |

## B. Secrets & personal data

| Check | How | Status |
| --- | --- | --- |
| No secrets or private values in **any commit** of either repo (API keys, tokens, Telegram token, test token, sheet IDs, credential IDs, phone) | Full-history scan of every file version (101 + 57 versions); scanner proven with a planted fake key | ✅ |
| No `.env`, `*.local.json`, `private/` or ID manifest ever committed | Same scan (file names across all history) | ✅ |
| Ignore rules cover `.env`, `private/`, `*.local.json`, `.portfolio-ids.json`, `builder/out/` | `git check-ignore` | ✅ |
| Public CV (current **and** every committed version) has no phone number | Text extraction of each PDF version | ✅ |
| Private CV with phone exists only in `private/` (never committed) | | ✅ |
| Built site contains no phone, keys, n8n host, test path or webhook env names | `grep` of `dist/` (one false positive: a random node ID containing "6660") | ✅ |
| Only public email in the site: `omarsheta784@gmail.com` (+ the `jane@company.com` placeholder) | `grep` of `dist/` | ✅ |
| Workflow downloads sanitized (no credentials, IDs, webhook IDs, personal data) | Sanitizer runs automatically before every build | ✅ |
| ⬜ **Revoke the Telegram bot token** you pasted in chat (@BotFather → `/revoke`) | | ⬜ |
| ⬜ **Delete the n8n API key** when the build work is finished (n8n → Settings → n8n API) | It also expires in 30 days | ⬜ |
| ⬜ GitHub account: enable **2FA** (Settings → Password and authentication) | | ⬜ |

## C. Portfolio site (Vercel)

| Check | How | Status |
| --- | --- | --- |
| Production build + type check + 172-link check pass | `npm run verify` | ✅ |
| Production dependencies: 0 known vulnerabilities | `npm audit --omit=dev` | ✅ |
| Security headers (nosniff, referrer, frame, permissions) and long cache for assets | `vercel.json` | ✅ |
| Accessibility / Best Practices / SEO 100 in local Lighthouse | Earlier runs | ✅ |
| ⬜ Import the GitHub repo into Vercel, project name `omar-sheta` (README §6) | | ⬜ |
| ⬜ After deploy: run **PageSpeed Insights** on home + one case study (local perf numbers were noisy) | | ⬜ |
| ⬜ After deploy: check the link preview with LinkedIn **Post Inspector** | | ⬜ |
| CV rebuilt with the live URL (`PORTFOLIO_URL=https://omarsheta.com`); public PDF links to omarsheta.com, no phone | PDF link targets + visual check | ✅ |
| Portfolio URLs in `n8n-workflows/README.md` + project READMEs → https://omarsheta.com | `git grep vercel.app` → none | ✅ |
| ⬜ Test on your phone: dark/light, menu, contact form, CV download | | ⬜ |

## C-CF. Portfolio on Cloudflare (current)

| Check | How | Status |
| --- | --- | --- |
| Worker runs the **same** contact logic; IP from `CF-Connecting-IP`; spoofed `X-Forwarded-For` / `X-Forwarded-Host` ignored; secrets only from the Worker env | `npm run test:worker` (9) + mutation check | ✅ |
| Static site under `wrangler dev`: headers from `_headers`, clean URLs, 404 page, immutable assets, downloads; full contact flow to a fake n8n; real form in a browser | `worker/worker.e2e.mjs` (15) | ✅ |
| Worker bundles for deploy (8 KB) | `wrangler deploy --dry-run` | ✅ |
| New contact secret in the n8n credential + password manager | DEPLOY-CLOUDFLARE §2 | ✅ |
| First deploy; both secrets set with `wrangler secret put` | §3 | ✅ |
| www → bare domain redirect (301) | §4 | ✅ |
| Real form message: success shown, email + `accepted` row (after the 25 s timeout fix) | §5 | ✅ |
| Scoped API token + GitHub secrets + `CF_DEPLOY_ENABLED=true` | §6 | ✅ |
| ⬜ PageSpeed + LinkedIn Post Inspector on https://omarsheta.com | | ⬜ |

## C-VPS. Portfolio on the VPS (paused: not your server)

| Check | How | Status |
| --- | --- | --- |
| VPS server (`server/server.mjs`) runs the **same** `api/contact.ts`; static serving with the `vercel.json` headers, clean URLs, 404 page | `npm run test:server` (25 tests) + real build served locally + form submitted in a browser to a fake n8n | ✅ |
| Path traversal impossible; spoofed `X-Forwarded-For` ignored unless from the trusted proxy; body capped while streaming | Same suite; mutation check confirmed the spoofing tests fail when the protection is removed | ✅ |
| Deploy script: auto-rollback on failed health check, manual rollback, pruning only this repo's images, SSH forced-command lockdown | `npm run test:deploy` (21 tests, stubbed Docker) | ✅ |
| ⬜ Docker image built and smoke-tested | Happens in GitHub Actions on the first push after `SITE_URL` is set (no Docker on the PC) | ⬜ |
| ⬜ Choose the hostname (own domain recommended) + DNS A record | DEPLOY-VPS §2, §6 | ⬜ |
| ⬜ Run the read-only preflight on the server and review it | DEPLOY-VPS §3 | ⬜ |
| ⬜ GitHub: `SITE_URL` variable, package visibility, SSH secrets | DEPLOY-VPS §4–5 | ⬜ |
| ⬜ Server: deploy user, `/opt/portfolio`, `portfolio.env` (secret typed on the server) | DEPLOY-VPS §5 (needs approval) | ⬜ |
| ⬜ Caddy: append the site block, validate, reload; confirm n8n still answers | DEPLOY-VPS §6 (needs approval) | ⬜ |
| ⬜ First deploy by hand, container→n8n probe (403), real form message, then `VPS_DEPLOY_ENABLED=true` | DEPLOY-VPS §7 | ⬜ |

## D. Contact form (site → n8n)

| Check | How | Status |
| --- | --- | --- |
| Endpoint validates input, blocks bots (honeypot), cross-site posts, oversized bodies and floods (rate limit) | 11 API test cases | ✅ |
| Webhook URL + secret are server-side only (never in the page) | `grep` of `dist/` | ✅ |
| Contact workflows built on n8n: **Contact · Core** + **Abuse Guard** (published, no external trigger), **Contact · Webhook** (Header Auth, OFF) | Deployed via API | ✅ |
| n8n re-validates, filters spam/HTML, rate-limits (3/email/h, 5/IP/h, 50/day), dedupes 24 h, logs, emails owner | 20 end-to-end checks incl. the real `api/contact.ts` → n8n over HTTPS | ✅ |
| Wrong secret → refused and nothing stored; raw IP never leaves Vercel (salted hash) | Same suite | ✅ |
| ⬜ Create the **Header Auth** credential in n8n with your own secret, select it on Contact · Webhook | `docs/DEPLOY-VERCEL.md` §B | ⬜ |
| ⬜ Turn on **Contact · Webhook**; add `CONTACT_WEBHOOK_URL` + `CONTACT_WEBHOOK_SECRET` in Vercel, then redeploy | §C–D | ⬜ |
| ⬜ Send a real message from the live site; confirm the email + sheet row (this also proves the function runs on Vercel) | §E | ⬜ |

## E. n8n instance hardening (before any live trigger)

| Check | How | Status |
| --- | --- | --- |
| HTTPS with a valid certificate | `curl` TLS verification | ✅ |
| Your existing workflows untouched; the portfolio scripts only ever modified `[Portfolio] …` workflows | API listing + script guards | ✅ |
| Every portfolio workflow reports failures to **Error Alerts** (published) | Deliberate-failure test emailed you | ✅ |
| Test Runner **off** (its URL returns 404) | HTTP check | ✅ |
| ⬜ n8n owner account: strong unique password + **2FA** (Settings → Personal → MFA) | | ⬜ |
| ⬜ **OpenAI spending limit**: platform.openai.com → Limits → set a monthly budget (e.g. $10) + email alert | Protects against loops or abuse | ⬜ |
| 14-day execution retention: already n8n 2.x's **default** (prune on, 336 h); pinned config ready in `n8n-workflows/ops/n8n-retention.env` | Checked against n8n's own config package for 2.48.7 | ✅ |
| ⬜ Check your server doesn't override it (one read-only command) | `n8n-workflows/ops/README.md` §1 | ⬜ |
| Backup script ready: workflows + encrypted credentials + database, 14-day rotation, optional off-server copy; syntax-checked, dry-run mode | `n8n-workflows/ops/n8n-backup.sh` | ✅ |
| ⬜ Save `N8N_ENCRYPTION_KEY` in your password manager; install the backup script + cron; do one test restore | `ops/README.md` §3–5 | ⬜ |
| ⬜ **Updates**: keep n8n current (you're on 2.48.7); check release notes before upgrading | | ⬜ |
| ⬜ **Timezone**: confirm `GENERIC_TIMEZONE` on the VPS, so "every day at 10:00" means *your* 10:00 | | ⬜ |
| ⬜ VPS: SSH key login only, firewall allows only 22/80/443, automatic security updates | | ⬜ |

## F. Before activating each live workflow

Do these **in order**, one project at a time, and watch the first real executions.

**Common to all three**
- ⬜ Use a **production** Google Sheet (a copy of the test sheet with test rows deleted), set its ID in `builder/<project>/config.local.json`, run `node builder/deploy.mjs`
- ⬜ Keep the sheets **private** (Share → Restricted). They contain personal data.

**Lead Management**
- ⬜ Gmail: create label `portfolio-leads` + a filter that applies it (e.g. to mail sent to `omarsheta784+leads@gmail.com`)
- ⬜ Turn on **Lead Mgmt · Intake**, submit the n8n form once yourself, confirm the row + reply, then turn on **Follow-up Schedule**
- ⬜ Decide where the n8n form link appears (it's a public URL; the spam filter + dedupe are in place)

**E-commerce Assistant**
- ✅ The **chat webhook** now requires the Header Auth secret, validates input (≤ 1,000 chars) and is rate-limited (10 per 10 min per email, 20 per IP, **300/day total**, which caps AI cost). Call it only from a backend that holds the secret, never from browser code.
- ⬜ Gmail label `portfolio-support` + filter, then turn on **Store Assistant · Intake** (or keep it as a demo only; it's a demo store)

**Content Automation**
- ⬜ Add a real brief (status `new`), turn on **Content · Weekly Briefs**, approve or reject from the email

**Optional channels**
- ⬜ Telegram: new token (after revoking) → n8n credential → send me its name + ID → I enable the Telegram nodes and test them
- ⬜ HubSpot: once you have a company website → private app → n8n credential → set CRM provider to `hubspot` → run the lead test suite again

## G. After launch

- ⬜ Check **Error Alerts** emails daily for the first week
- ⬜ Watch the OpenAI usage dashboard for the first week
- ⬜ Re-run the test suites after any workflow change: `node builder/lead/test.mjs` etc. (Test Runner on, then off)
- **Rollback:**
  - Vercel → Deployments → previous → **Instant Rollback**.
  - n8n → toggle the workflow **off**.
  - Nothing else depends on them.
