# Production-readiness & security checklist

Do this **before** deploying the portfolio to Vercel and **before** turning on any live n8n trigger.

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
| ⬜ Rebuild the CV with your live URL: `$env:PORTFOLIO_URL="https://…"; node scripts/cv/build-cv.mjs`, then commit | | ⬜ |
| ⬜ Update the portfolio URLs in `n8n-workflows/README.md` + project READMEs if your address isn't `omar-sheta.vercel.app` | | ⬜ |
| ⬜ Test on your phone: dark/light, menu, contact form, CV download | | ⬜ |

## D. Contact form (site → n8n)

| Check | How | Status |
| --- | --- | --- |
| Endpoint validates input, blocks bots (honeypot), cross-site posts, oversized bodies and floods (rate limit) | 11 API test cases | ✅ |
| Webhook URL + secret are server-side only (never in the page) | `grep` of `dist/` | ✅ |
| ⬜ Import `portfolio-contact-form/workflow.json`, set **Header Auth** (`X-Webhook-Secret`), connect Gmail, publish | n8n-workflows README | ⬜ |
| ⬜ Add `CONTACT_WEBHOOK_URL` + `CONTACT_WEBHOOK_SECRET` in Vercel (Production + Preview), then **redeploy** | | ⬜ |
| ⬜ Send a real test message from the live site; confirm the email arrives | This also confirms the Vercel Function runs (only tested locally so far) | ⬜ |

## E. n8n instance hardening (before any live trigger)

| Check | How | Status |
| --- | --- | --- |
| HTTPS with a valid certificate | `curl` TLS verification | ✅ |
| Your existing workflows untouched; the portfolio scripts only ever modified `[Portfolio] …` workflows | API listing + script guards | ✅ |
| Every portfolio workflow reports failures to **Error Alerts** (published) | Deliberate-failure test emailed you | ✅ |
| Test Runner **off** (its URL returns 404) | HTTP check | ✅ |
| ⬜ n8n owner account: strong unique password + **2FA** (Settings → Personal → MFA) | | ⬜ |
| ⬜ **OpenAI spending limit**: platform.openai.com → Limits → set a monthly budget (e.g. $10) + email alert | Protects against loops or abuse | ⬜ |
| ⬜ **Execution-data retention**: personal data (names, emails, messages) is stored in executions. On the VPS set `EXECUTIONS_DATA_PRUNE=true` and `EXECUTIONS_DATA_MAX_AGE=336` (14 days), then restart n8n | | ⬜ |
| ⬜ **Backups**: back up the n8n database and the `N8N_ENCRYPTION_KEY` (without it, saved credentials can't be decrypted after a restore) | Contabo snapshot + copy of the key in your password manager | ⬜ |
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
- ⚠️ The **chat webhook** (`/webhook/store-assistant-chat`) has no authentication. Each call costs two AI requests. **Don't publish it** unless it sits behind a protected proxy (like the site's contact endpoint) or you add rate limiting. The Gmail channel is safe to enable.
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
