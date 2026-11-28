# HANDOFF: Omar Sheta portfolio + n8n portfolio workflows

> **For a fresh Claude Code session.** Read this file top to bottom before doing anything.
> Last updated: **2026-11-28 (evening)**. Status was verified from the live instance and Git the same day. **Start with §0 (tomorrow's plan).**
> This file is in a **public** repo: it contains **no secrets, API keys, passwords, tokens, credential IDs, sheet IDs or workflow IDs**. Section 6 explains where those live locally (git-ignored).

---

## 0. Tomorrow: VPS go-live, in order

**Where we stopped (2026-11-28):** the VPS hosting variant is built, tested locally, committed and pushed (`279144c`). The first GitHub Actions run of **Deploy to VPS** passed `test`; `image` and `deploy` were **skipped**, as designed (the `SITE_URL` and `VPS_DEPLOY_ENABLED` variables don't exist yet). **Nothing has been deployed. The VPS, Caddy and n8n are untouched.** No secrets were read.

Each step says who does it. 🔐 = server or account change: **the user approves it explicitly first.** Full detail: [docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md).

1. **User: choose the hostname.** Recommended: an own (sub)domain. A sub-path on the n8n host is supported, but discouraged (it shares an origin with the n8n editor's cookies). This blocks everything below.
2. **User: run the read-only preflight** (`deploy/vps/preflight.sh <hostname>`, DEPLOY-VPS §3). Read it before sharing it, then paste it. **Claude** reviews it:
   - free RAM ≥ 300 MB and disk ≥ 2 GB
   - Docker Engine ≥ 24 and Compose ≥ 2.20
   - Caddy ≥ 2.6, and whether it runs under **systemd or Docker** (Docker → DEPLOY-VPS §8: one network line in Caddy's compose file, needs approval)
   - port 8080 free (otherwise `deploy.conf`)
   - firewall 22/80/443 only, SSH key-only
   - n8n's container names and memory baseline
3. 🔐 **User: DNS** A record (and AAAA if there's IPv6) → VPS.
4. 🔐 **User: GitHub variable `SITE_URL`** = `https://<hostname>`. Next push or manual run → image built and smoke-tested → make the GHCR package `portfolio` **public** (DEPLOY-VPS §4).
5. 🔐 **User: server setup** (DEPLOY-VPS §5):
   - the `portfolio-deploy` user and `/opt/portfolio`
   - `portfolio.env`: **the user types the secret on the server**, never in chat
   - the CI SSH key, locked with `restrict,command="/opt/portfolio/deploy.sh"`
   - the GitHub secrets `VPS_HOST`, `VPS_USER`, `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` (host key verified by fingerprint)
6. 🔐 **User: Caddy** (DEPLOY-VPS §6): back up, append `deploy/vps/Caddyfile.portfolio` with the real hostname, `caddy validate`, then a graceful reload. Then confirm n8n still answers (webhook probe → 403).
7. 🔐 **User: first deploy by hand** (DEPLOY-VPS §7):
   - `deploy.sh deploy <sha>`, then `status`
   - container → n8n probe without the secret → **403**
   - check the site on phone and desktop
   - **a real contact-form message**: success message + Gmail + `Submissions` row `accepted`. This is the first proof of the path with the real secret
8. 🔐 **User: set `VPS_DEPLOY_ENABLED=true`** (optional: add yourself as required reviewer on the `production` environment). From then on, every push to `main` deploys automatically.
9. **Claude, after go-live:**
   - change the fallback URL in `astro.config.mjs` and the `omar-sheta.vercel.app` links in both READMEs to the real URL
   - rebuild the CV with `PORTFOLIO_URL`
   - tick the C-VPS rows in `docs/LAUNCH-CHECKLIST.md`
   - commit and push

**Not verified yet:** the Docker image build (no Docker on the PC; CI does it once `SITE_URL` is set), the container on the real server, and Caddy → container → n8n end to end.

---

## 1. TL;DR: where things stand

| Area | Status |
| --- | --- |
| Portfolio site (Astro) | **Complete, verified, pushed. NOT deployed.** `npm run verify` passes; Lighthouse 100/100/100 (A11y/BP/SEO) on all pages |
| Hosting decision | **Decided: the existing Contabo VPS**, next to n8n (§10). The VPS variant is built, tested locally, **pushed**, and passed CI tests; **nothing is on the server yet**. Vercel stays as a documented alternative |
| n8n portfolio workflows | **3 projects + contact form built and tested** on the user's self-hosted n8n 2.48.7 (80/80 end-to-end checks) |
| Contact form backend | **Contact · Webhook is PUBLISHED** (by the user) with **Header Auth** configured. Probe without the secret → **403**, verified 2026-11-28 |
| Other public triggers | Lead Intake, Store Intake, Follow-up Schedule, Content Weekly Briefs, Test Runner: **all OFF** |
| GitHub | Both repos pushed, working trees clean (§5) |
| Next step | §0: hostname → read-only preflight → (with approval) DNS, GitHub variables/secrets, server setup, Caddy block, first deploy, real contact-form message |

---

## 2. The user and the ground rules (important)

- **User:** Omar Sheta, AI & Data Science student (Horus University, Egypt, expected 2028), positioning as **"AI Automation Developer (n8n · LLMs · APIs)"** for remote US/international clients and agencies.
- **Honesty rules (user-mandated):**
  - No invented clients, testimonials, metrics or experience.
  - The projects are **personal projects tested with sample data**. The e-commerce project uses a **demo store**.
  - HubSpot is "prepared", **not tested**. No WhatsApp (never built).
- **Approval rules (user-mandated):**
  - **Ask before:** activating production workflows, deploying publicly, any server change, anything destructive.
  - **Never** modify or delete the user's **existing (non-`[Portfolio]`) workflows**.
  - **Never** handle secrets: the user creates credentials and secrets; Claude only receives credential **IDs**.
  - Commit and push to `main` has been routinely approved for both repos in this project.
- **Style the user likes:** do everything possible autonomously; ask only for credentials, approvals and manual auth; end with a clear report (done / test results / blockers / exact manual steps).
- **Platform:** Windows 11, PowerShell + Git Bash, Node **24.21**, Chrome installed. Python 3.13 exists, but **no packages** are installed globally.

---

## 3. Folder layout

```
Documents/portfolio/                      ← GitHub: 0marsheta/portfolio (public)
├─ src/                                   Astro 7 + Tailwind 4 + TypeScript site
│  ├─ config/site.ts                      ALL personal info (name, role, email, links, bio, skills, tools)
│  ├─ content/projects/*.md               3 case studies (typed collection; schema in src/content.config.ts)
│  ├─ components/home|project|layout|ui   Hero(NodeGraph), TrustStrip, Work, Services, Process, About, Contact(+ContactForm)…
│  ├─ lib/assets.ts                       auto-detects images/CV/workflow downloads by FILE NAME (missing → section hidden)
│  └─ pages/                              /, /projects/[slug], /404, /og/[slug].png (satori), /robots.txt
├─ api/contact.ts                         Vercel Function: validates, honeypot, same-origin, rate limit, salted IP hash → n8n
├─ public/cv/Omar-Sheta-CV.pdf            PUBLIC CV (no phone), generated by scripts/cv/
├─ public/workflows/<slug>.json           sanitized Core workflow downloads (scanned before every build)
├─ scripts/                               sanitize-workflows.mjs (prebuild), check-links.mjs, generate-icons.mjs, cv/
├─ docs/                                  DEPLOY-VERCEL, LAUNCH-CHECKLIST, WORKFLOW-GUIDE, DEMO-RECORDING-PLAN
├─ private/                               GIT-IGNORED: cv.local.json (phone) + private CV PDF
├─ TODO.md, README.md, HANDOFF.md
└─ n8n-workflows/                         GIT-IGNORED here; its OWN repo: 0marsheta/n8n-workflows (public)
   ├─ ai-lead-management/ ai-ecommerce-assistant/ ai-content-automation/ portfolio-contact-form/
   │     sanitized exports (placeholders instead of IDs) + README per project
   ├─ builder/                            generates every workflow from code (see §7)
   ├─ scripts/n8n-api.mjs                 GUARDED API helper (only touches "[Portfolio] …" workflows it created; no delete)
   ├─ scripts/sanitize-check.mjs          secret/PII scanner (+ GitHub Action on push)
   ├─ ops/                                n8n-backup.sh, n8n-retention.env, README (backup/restore/retention)
   └─ .env, .portfolio-ids.json, builder/**/*.local.json   GIT-IGNORED local state (§6)
```

---

## 4. Portfolio site: architecture and features

- **Stack:** Astro 7.4 (static output), Tailwind 4 via `@tailwindcss/vite`, TypeScript strict, Geist fonts (self-hosted). `trailingSlash: 'never'`. Node pinned `24.x` (`package.json` engines). Astro requires Node ≥ 22.23.4.
- **Site URL logic** (`astro.config.mjs`): the `SITE_URL` env var, else Vercel's production URL, else `https://omar-sheta.vercel.app`. `BASE_PATH` env supports sub-path hosting (used for GitHub Pages, and possible on a VPS).
- **Design:** dark default + light toggle; coral accent `#FF6A4D` (text variants `#FF7A5E` dark / `#C2401F` light for AA contrast); reveal-on-scroll; all animation is compositor-friendly and respects reduced motion.
- **Content:** 3 case studies rewritten from the **tested** builds; downloads + "View on GitHub" enabled; metrics intentionally **commented out** (no real business numbers yet).
- **Headshot:** `src/assets/headshot.jpg` (metadata stripped).
- **CV:** `node scripts/cv/build-cv.mjs` builds the public PDF (no phone) and `private/Omar-Sheta-CV-private.pdf` (phone from `private/cv.local.json`). Set `PORTFOLIO_URL` to add the live site link.
- **Contact form** (`src/components/home/ContactForm.astro`): client validation, loading/success/error states, aria-live announcements. It POSTs to `/api/contact`.
  - `api/contact.ts` (Vercel Function) uses env `CONTACT_WEBHOOK_URL` + `CONTACT_WEBHOOK_SECRET`. It sends the header `X-Webhook-Secret` and passes n8n's **429** and **400** back to the visitor.
  - It sends n8n `ipHash = sha256(secret:ip)[:24]`, never the raw IP.
  - Locally, `npm run dev` serves the same handler through a Vite middleware (`contactApiDev` in `astro.config.mjs`), reading `CONTACT_*` from `.env`.
- **Quality gates:**
  - `npm run verify` = workflow secret scan → `astro check` → build → 172-link check.
  - The last results: 0 errors; Lighthouse A11y/BP/SEO 100 on every page, mobile and desktop.
  - A responsive sweep (5 pages × 5 widths × 2 themes) is clean after fixing a mobile clipping bug in the contact card.
- **Security headers:** `vercel.json` (nosniff, referrer, frame, permissions, immutable asset cache, 15 s function limit).

---

## 5. GitHub status (both clean, pushed)

| Repo | Latest commit | Notes |
| --- | --- | --- |
| `0marsheta/portfolio` | `279144c` Add VPS hosting: Node server, Docker, Caddy block, deploy workflow with rollback | This handoff update is committed on top of it. Before pushing it, the commit was scanned: no keys/tokens/private keys/sheet IDs, no `private/`, `.env` or `*.local.json` files, only placeholder and documentation IPs. Actions run *Deploy to VPS*: `test` ✔, `image` / `deploy` skipped (by design) |
| `0marsheta/n8n-workflows` | `24d39a8` Pre-launch: contact form, Abuse Guard, hardened intakes, failure tests, ops | GitHub Action runs the sanitizer on push |

- **Full-history secret scan** of both repos (every version of every file) found **no** keys, tokens, IDs or phone number. The scanner was proven to work by planting a fake key in a throwaway repo, which it caught. Repeat the scan before any big publish.
- **Git identity** (repo-local): Omar Sheta / the owner email. Commit messages end with the `Co-Authored-By` line from the session's attribution rules.

---

## 6. n8n instance

- **Host:** self-hosted on a **Contabo VPS** behind **Caddy**; n8n **2.48.7**; public HTTPS host `vmi3593541.contaboserver.net` (valid TLS).
- **API access:** an n8n API key created by the user lives in `n8n-workflows/.env` (`N8N_URL`, `N8N_API_KEY`; git-ignored). It was created 2026-11-27 with a **30-day expiry**. **Never print it.** The user should delete it when the build work is done.
- **User's existing workflows: DO NOT TOUCH.** These are `HVAC - Error Alert Test`, `HVAC - Error Alerts`, `ABC Heating - AI Booking`, `HVAC - Lead Intake V1`, `ABC Heating - Telegram`. The existing Telegram bot belongs to "ABC Heating - Telegram": **reusing it in a trigger would break that live bot** (one webhook per bot).
- **Credentials used** (names only; IDs in `builder/credentials.local.json` and `builder/guard/config.local.json`):
  - OpenAI ("open ai first one")
  - Gmail OAuth2 ("Gmail account 21")
  - Google Sheets OAuth2 ("Google Sheets account 26")
  - Header Auth "Portfolio webhook secret" (header `X-Webhook-Secret`, created by the user 2026-11-28)
- **Not yet created:**
  - HubSpot: blocked, because the user has no company website yet.
  - Telegram: the user pasted a bot token **in chat** on 2026-11-27. Claude did not use or store it. The user should `/revoke` it, then create the credential with a new token.
- **Google Sheets** (all in the user's Drive; IDs in the local config files):
  - "Portfolio · AI Lead Management": tabs `Leads`, `Contacts`, `Activity`
  - "Portfolio · AI E-commerce Assistant (demo store)": `Orders`, `Knowledge`, `Tickets`, `Conversations`
  - "Portfolio · AI Content Automation": `Brand`, `Briefs`, `Content`
  - "Portfolio · Contact form & rate limits": `RateLog`, `Submissions`

### Portfolio workflows (state verified 2026-11-28)
| Workflow | Role | State |
| --- | --- | --- |
| [Portfolio] Error Alerts | Error Trigger → Gmail to owner; set as error workflow for all portfolio workflows | published |
| [Portfolio] Abuse Guard | Sub-workflow: sliding-window limits per key / IP / global, hashed keys in `RateLog` | published (no external trigger) |
| [Portfolio] CRM · Upsert Contact | Sub-workflow: provider `sheets` (live) or `hubspot` (REST, untested) | published (no external trigger) |
| [Portfolio] Contact · Core | Validate → spam/HTML filter → Abuse Guard → 24 h dedupe → `Submissions` → Gmail to owner | published (no external trigger) |
| [Portfolio] **Contact · Webhook** | `POST /webhook/portfolio-contact`, **Header Auth**, responds 200/400/429 JSON | **PUBLISHED** (user); no secret → 403 ✔ |
| [Portfolio] Lead Mgmt · Core | Validate → dedupe → AI score (gpt-5-mini, strict schema) → CRM → alerts → reply → log | published (no external trigger) |
| [Portfolio] Lead Mgmt · Follow-ups | Day 2/5/10 follow-ups; stops on reply | published (no external trigger) |
| [Portfolio] Lead Mgmt · Intake | n8n Form + Gmail (`label:portfolio-leads`) → Abuse Guard → Core; Telegram nodes omitted until a credential exists | **OFF** |
| [Portfolio] Lead Mgmt · Follow-up Schedule | Daily 10:00 → Follow-ups | **OFF** |
| [Portfolio] Store Assistant · Core | Classify → verify order by email → grounded reply → ticket → log | published (no external trigger) |
| [Portfolio] Store Assistant · Intake | Gmail (`label:portfolio-support`) + chat webhook `store-assistant-chat` (**Header Auth** attached), validation, Abuse Guard | **OFF** |
| [Portfolio] Content · Core | Brand → 3 ideas → 4 platform drafts → rules in code → Gmail send-and-wait approval | published (no external trigger) |
| [Portfolio] Content · Weekly Briefs | Monday 09:00 → briefs with status `new` → Core | **OFF** |
| [Portfolio] Test Runner | Token-protected test webhook (path + token in `builder/instance.local.json`, **rotated** 2026-11-28) | **OFF** (turn on only for tests/demos) |

**Rate limits** (`builder/guard/logic.mjs`):

| Scope | Per email | Per IP | Global |
| --- | --- | --- | --- |
| contact | 3 / h | 5 / h | 50 / day |
| chat | 10 / 10 min | 20 / 10 min | 300 / day (AI cost cap) |
| support_email | 5 / h | – | 200 / day |
| lead_form | 3 / h | – | 100 / day |
| lead_email | 5 / h | – | 200 / day |

**n8n 2.x rules learned the hard way:**
- A published workflow can only call **published** sub-workflows.
- Error workflows must be published.
- Publishing fails if any node lacks a required credential or parameter, so the builder omits Telegram nodes without a credential.
- A `PUT` on an active workflow republishes it.
- The public API can't list credentials (403) and can't run workflows. That's why the Test Runner exists.

---

## 7. Builder, deploy and test tooling (in `n8n-workflows/`)

| Command | What it does |
| --- | --- |
| `node builder/build-all.mjs` | Writes all instance-specific workflows to `builder/out/` (git-ignored) |
| `node builder/build-all.mjs --export` then `node scripts/sanitize-check.mjs --fix <dirs>` | Sanitized copies into the project folders (for GitHub); copy each `workflow-core.json` to the portfolio's `public/workflows/<slug>.json` |
| `node builder/deploy.mjs` | Build + push in dependency order; publishes **only** sub-workflows + Error Alerts. Intakes, schedules and the Contact Webhook are never auto-published. `--runner` also publishes the Test Runner |
| `node scripts/n8n-api.mjs whoami \| inspect \| push \| get \| activate \| deactivate \| executions \| execution <id>` | Guarded API helper (refuses non-`[Portfolio]` workflows; redacts secret headers in output) |
| `node --test builder/*/logic.test.mjs` | 23 unit tests (pure logic injected into Code nodes) |
| `node builder/{lead,store,content,guard}/test.mjs` | End-to-end suites (**Test Runner must be ON**; turn it OFF afterwards) |
| `node builder/content/test.mjs --email-approval` / `--check-approval` | Real Gmail approval test (the user clicks in the email) |
| `node builder/demo.mjs <lead\|store\|content> <step>` | One-sample-at-a-time driver for screen recordings |

**How the builder works:**
- Business logic lives in `builder/<project>/logic.mjs`. These pure functions are unit-tested and injected into Code nodes via `.toString()`.
- Workflow graphs live in `builder/<project>/build.mjs`, with helpers in `builder/lib.mjs`.
- Node versions were taken from n8n 2.48's own node catalog.

**Local state (git-ignored, required to deploy and test):**
- `.env` (API key)
- `.portfolio-ids.json` (workflow name → ID)
- `builder/instance.local.json` (owner email, model, Test Runner path + token)
- `builder/credentials.local.json` (credential IDs)
- `builder/<project>/config.local.json` (sheet IDs, settings; the guard one also holds the Header Auth credential reference)

**Test-only failure injection:** a `testFail` field (`ai`, `crm`, `classifier`, `writer`) is honored **only** when `isTest: true`. Unit tests verify that real traffic ignores it.

---

## 8. Test results (latest runs on the live instance, 2026-11-28)

| Suite | Result | Highlights |
| --- | --- | --- |
| Contact + Abuse Guard | **20/20** | Runs the **real `api/contact.ts`** → n8n over HTTPS: valid 200; duplicate not re-emailed; invalid 400 + fields; spam/`<script>` filtered silently; 4th message 429 shown to the visitor; per-IP limit; cross-site 403; wrong secret refused and nothing stored; salted IP hash only |
| Lead Management | **30/30** | Hot/warm/vague/spam/invalid/injection (score 5)/Spanish/duplicate/reply; AI outage → needs_review + safe reply; CRM outage → still replied + logged; 12-day follow-up simulation |
| E-commerce Assistant | **16/16** | Verified tracking only for the matching email; wrong email leaks nothing; KB answers; high-priority ticket for an angry complaint; injection refused; classifier/writer outages → ticket + holding reply |
| Content Automation | **14/14** + real approval click | 3 ideas; 4 platforms; X ≤ 280; limits, no links or banned words; approve/reject/expired states |
| Unit tests | **23/23** | |
| VPS server (`npm run test:server`, local) | **25/25** | Static serving + headers, path traversal, spoofed `X-Forwarded-For`, honeypot, cross-site 403, 413/415/400, rate limit, n8n 429/400/5xx/down, wrong secret, not configured. Mutation check: removing the spoofing protection fails 2 tests. Also passed in GitHub Actions |
| Deploy script (`npm run test:deploy`, stubbed Docker) | **21/21** | Auto-rollback, manual rollback, pruning only this repo's images, SHA validation, forced-command lockdown. Also passed in GitHub Actions |
| Browser, real build via VPS server → fake n8n | ✔ | "Message sent" shown; secret header received; only the hashed IP sent |
| Live webhook probe (published, Header Auth) | **403** for no/wrong/empty secret and a wrong header; 0 executions created | Path **with** the real secret is still unproven until the first live form message |

**Known flakiness (not bugs):**
- Intermittent TCP timeouts to the VPS: the test kit retries connection failures only.
- Google Sheets API quota (about 60 requests/min): the test kit paces calls at 2.5 s; wait a minute and re-run on a 429.

---

## 9. Decisions and their reasons (don't silently undo)

- **Accent coral, not violet:** it stands apart from typical AI sites and nods to n8n.
- **Site title:** "AI Automation **Developer**" everywhere (site, CV, n8n signatures), plus "Open to US & international clients". The user wanted no exaggeration.
- **Google Sheets as the CRM:** HubSpot signup is blocked. The CRM is a **swappable sub-workflow** (`provider` setting).
- **Two-step AI** in the store assistant (classify, then write from verified facts only), and a **confidence threshold of 0.75**. Escalate when in doubt.
- **Contact form: no auto-acknowledgment email to the sender.** It would let anyone mail arbitrary third parties.
- **Rate limits in Google Sheets:** simple and auditable at portfolio scale. Under a flood they **fail closed** (Sheets quota). Use Redis/Upstash at real scale.
- **Retention:** n8n 2.x **already defaults** to pruning at 336 h (14 days). `ops/n8n-retention.env` pins it, and the user checks for overrides.
- **The Test Runner is opt-in** (`deploy.mjs --runner`). Its token and path were rotated after a partial token appeared in diagnostic output.

---

## 10. Hosting: the Contabo VPS (decided 2026-11-28)

**Built (option 1 below), tested locally, documented in [docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md). Not deployed; no server change made.**

- `server/server.mjs`: zero-dependency Node server. It serves `dist/` from an in-memory index (no traversal possible) with the `vercel.json` headers, and runs the **unchanged** `api/contact.ts` (Node 24 strips types natively). It rewrites `X-Forwarded-For` to one verified client IP (trusted only from private/loopback peers, i.e. Caddy), caps bodies while streaming, and exposes `/healthz` → `{ok, release}`.
- `api/contact.ts`: one change. The rate-limit map now evicts expired entries before its 5,000-entry safety clear, since a long-running process would otherwise let an IP flood reset everyone's counters.
- `Dockerfile` (build on bookworm-slim, run on node:24-alpine as `node`), `.dockerignore` (excludes `private/`, `.env*`, `n8n-workflows/`).
- `deploy/vps/`: `compose.yaml` (project `portfolio`, read-only, caps dropped, 192 MB / 0.5 CPU, `127.0.0.1:8080`), `deploy.sh` (SSH forced command: `deploy <sha>` / `rollback [<sha>]` / `status`, auto-rollback, keeps 5 releases), `deploy.test.sh`, `preflight.sh` (read-only), `Caddyfile.portfolio`, `portfolio.env.example`.
- `.github/workflows/deploy-vps.yml`: test → image to GHCR (skipped until the `SITE_URL` repo variable exists) → deploy (skipped until `VPS_DEPLOY_ENABLED=true`). A manual run with a SHA = rollback.
- `deploy-pages.yml` is now **manual-only**, so it doesn't publish a second copy on every push.
- **Tests:** `npm run test:server` 25/25, `npm run test:deploy` 21/21, a browser submission through the real build to a fake n8n, and a simulated image layout. **Docker itself is untested locally** (not installed on the PC); CI builds and smoke-tests the image.

The original comparison, for reference:

| | Vercel (prepared) | Contabo VPS |
| --- | --- | --- |
| Cost | Free hobby tier | Already paid |
| Static site | Global CDN, automatic HTTPS, preview deploys, instant rollback | Caddy can serve `dist/`; single location |
| `/api/contact` | Runs as-is (Vercel Function) | **Needs a replacement** (see below) |
| Isolation | Site and n8n on separate infrastructure | Site shares the box with n8n: more load and attack surface on the automation server |
| Domain / HTTPS | `*.vercel.app` free | Needs a hostname. Either a new (sub)domain pointing to the VPS (Caddy auto-HTTPS), or a sub-path on the n8n host (`BASE_PATH=/portfolio`, supported by the build) |
| Deploys | Automatic on `git push` | Manual or scripted (`git pull && npm ci && npm run build`) or a GitHub Action over SSH |

**If the VPS is chosen, `/api/contact` must be replaced, because `api/contact.ts` is a Vercel Function. Options:**
1. **Small Node service** (recommended for parity): run the same `POST(Request)` handler from `api/contact.ts` under a tiny Node HTTP server (systemd or Docker), reverse-proxied by Caddy at `/api/contact`.
   - Keeps every protection: validation, honeypot, origin check, rate limit, salted IP hash, and the secret on the server.
   - Needs `CONTACT_WEBHOOK_URL` / `CONTACT_WEBHOOK_SECRET` in that service's environment.
2. **Caddy-only proxy:** Caddy forwards `/api/contact` to the n8n webhook and injects the `X-Webhook-Secret` header from an env var.
   - Simpler, but it **loses the Vercel-side checks**. n8n would then receive the raw client IP, which would sit in execution data for up to 14 days, and the form's **honeypot (`website`) is not checked in Contact · Core** today.
   - If you choose this, add a honeypot check to Contact · Core, and hash the IP inside n8n before anything is stored.
3. **Hybrid:** host the static site on the VPS but keep the function on Vercel. Possible but awkward (CORS/origin), so not recommended.

**Other VPS considerations:**
- Caddyfile changes need the user's approval and are server changes.
- Keep `SITE_URL` / `BASE_PATH` consistent with the chosen URL, so canonicals and the sitemap are right.
- Add the site's build output to backups, or rebuild it from Git (preferred).
- Make sure n8n's resources aren't starved by the site (static files are light; a Node service is small).

**Claude has not modified the server and must ask before any server change.**

---

## 11. Remaining tasks

### Needs the user (credentials, approvals, server access)
1. **VPS go-live:** follow **§0** step by step ([docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md)).
2. **After deploy:** send a real contact-form message. This proves the path **with** the real secret, plus the Gmail email and the `Submissions` row. Then rebuild the CV with `PORTFOLIO_URL` and fix any `omar-sheta.vercel.app` links in the READMEs if the URL differs.
3. **Security hygiene:**
   - revoke the Telegram token pasted in chat
   - turn on 2FA for n8n and GitHub
   - set an OpenAI monthly spending limit
   - delete the n8n API key when the build work is done (it expires in about 30 days anyway)
4. **VPS ops** (`n8n-workflows/ops/README.md`):
   - check that no retention override exists
   - save `N8N_ENCRYPTION_KEY` in a password manager
   - install `n8n-backup.sh` with its cron
   - do one test restore
5. **Go-live of other workflows (each needs explicit approval):**
   - Gmail labels and filters: `portfolio-leads`, `portfolio-support`
   - then Lead Intake + Follow-up Schedule, Store Intake (Gmail channel), and Content Weekly Briefs
   - consider using **production copies** of the test sheets
6. **Optional:** Telegram (new bot → credential ID → Claude enables nodes and tests); HubSpot (needs a company website).

### Claude can do (when asked)
- Review the preflight output, guide each go-live step in §0, and fix anything CI reports on the first image build. Any server change needs approval.
- Re-run all suites after changes; keep the README, TODO and LAUNCH-CHECKLIST current.
- Help with demo recordings ([docs/DEMO-RECORDING-PLAN.md](docs/DEMO-RECORDING-PLAN.md)) and screenshots. Image slots: `src/assets/projects/<slug>/{cover,workflow,poster}.png` plus `n8n-workflows/<slug>/screenshots/`.
- Add real metrics only when the user supplies measured numbers.

### Content still open (`TODO.md`)
- Calendly / Upwork links (hidden while empty)
- Demo videos + screenshots
- The user should read the case studies and CV in their own voice
- Confirm the LinkedIn URL opens their profile
- Fill in the GitHub profile (name, bio, website)

---

## 12. Gotchas for the next session

- **Windows line endings and escaping:** heredocs and Python string replacements in this environment corrupted `\n`, `\u0000` and `\1` several times (real newlines or control characters inside JS regexes). Prefer the **Edit tool** for exact replacements, and re-validate built workflows.
  - `node builder/build-all.mjs` and the connection/Code-syntax checker pattern used in this project catch most of it.
  - Scan for control characters after edits.
- **No Docker, WSL, `gh` or `shellcheck` on the PC.** Docker is tested only in CI. Check Actions runs read-only via `https://api.github.com/repos/0marsheta/portfolio/actions/runs` (the repo is public). The deploy script is tested with stubs (`npm run test:deploy`).
- **Pushes to `main` run *Deploy to VPS*.** Once `SITE_URL` is set, every push builds and publishes an image to GHCR; once `VPS_DEPLOY_ENABLED=true`, every push **deploys**. Treat pushes as deploys from then on.
- **Never print secrets:** don't `cat` `.env` or `*.local.json`. `n8n-api.mjs execution` redacts `x-test-token`, `x-webhook-secret`, `authorization`, `cookie` and `x-n8n-api-key`.
- **Activation discipline:** pushes never activate. Activate only sub-workflows (via `deploy.mjs`) or with explicit user approval. **Turn the Test Runner off after every test session.**
- **Long-running commands** (test suites take 3–5 min) need generous timeouts. Sleep-based waits may be blocked; do other work while the Sheets quota resets.
- **Browser pane:** the preview server may serve cached CSS after rebuilds, so do a hard reload. The app's built-in preview launcher may point at an old scratch folder; start servers with Bash in the background instead.
- **Deleting git worktrees** that contain a `node_modules` *junction*: delete the junction first (`(Get-Item path).Delete()`), never recursively.

---

## 13. Quick start for a fresh session

```powershell
cd $HOME\Documents\portfolio
git pull; git -C n8n-workflows pull
npm ci
npm run verify                                   # site: secret scan, type check, build, link check
cd n8n-workflows
node scripts/n8n-api.mjs whoami                  # confirms API access + workflow states (needs .env)
node --test builder/lead/logic.test.mjs builder/store/logic.test.mjs builder/content/logic.test.mjs builder/guard/logic.test.mjs
```

Then read [docs/LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md) and [TODO.md](TODO.md), and ask the user which hosting option they chose.
