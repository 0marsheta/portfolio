# Omar Sheta: Portfolio

Personal portfolio for **Omar Sheta, AI Automation Developer (n8n · LLMs · APIs)**.
Built with **Astro 7 + Tailwind CSS 4 + TypeScript**, fully static, with almost no JavaScript.

- 🏠 One-page home: hero, tools, case studies, services, process, about, contact
- 📄 A case study page for each project, generated from one Markdown file
- 🌗 Dark by default, with a light-mode toggle
- 🔒 Workflow JSON files are scanned for secrets before every build
- 📨 Contact form with validation, spam protection and a secure server-side endpoint that forwards to n8n
- ⚡ Lighthouse (local production build): 100 Accessibility, Best Practices and SEO on every page tested. Check Performance on the live site with [PageSpeed Insights](https://pagespeed.web.dev/); local runs on a busy laptop are noisy.

**Guides in `docs/`:**
- [DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md): deploy step by step
- [LAUNCH-CHECKLIST.md](docs/LAUNCH-CHECKLIST.md): security and readiness
- [WORKFLOW-GUIDE.md](docs/WORKFLOW-GUIDE.md): every n8n node explained, for demos and interviews
- [DEMO-RECORDING-PLAN.md](docs/DEMO-RECORDING-PLAN.md): how to record the videos

---

## Contents

1. [Run it locally](#1-run-it-locally)
2. [Project structure](#2-project-structure)
3. [Edit your info](#3-edit-your-info)
4. [Add or edit a project](#4-add-or-edit-a-project)
5. [Replace placeholders (images, video, CV, workflow files)](#5-replace-placeholders)
6. [Deploy (Cloudflare primary; VPS and Vercel alternatives)](#6-deploy)
7. [Deploy to GitHub Pages (alternative)](#7-deploy-to-github-pages-alternative)
8. [Custom domain later](#8-custom-domain-later)
9. [Publish the n8n-workflows repo](#9-publish-the-n8n-workflows-repo)
10. [Contact form setup](#10-contact-form-setup)
11. [Commands](#11-commands)
12. [Design system](#12-design-system)

---

## 1. Run it locally

You need **Node.js 22 or newer** ([download](https://nodejs.org)). Check with `node -v`.

```bash
npm install        # first time only
npm run dev        # start the dev server → http://localhost:4321
```

Edit any file and the browser refreshes automatically. Stop the server with `Ctrl + C`.

Before deploying, run the full check:

```bash
npm run verify     # secret scan → type check → production build → broken-link check
npm run preview    # view the production build at http://localhost:4321
```

---

## 2. Project structure

```
portfolio/
├─ src/
│  ├─ config/site.ts            ← YOUR INFO (name, email, links, bio, skills, tools)
│  ├─ content/projects/*.md     ← ONE FILE PER CASE STUDY
│  ├─ content.config.ts         ← the schema (what fields a project needs)
│  ├─ assets/                   ← images (auto-optimized to WebP/AVIF)
│  │  ├─ headshot.jpg           ← (add) About photo
│  │  └─ projects/<slug>/       ← (add) cover.png, workflow.png, poster.png
│  ├─ components/
│  │  ├─ home/                  ← Hero, NodeGraph, TrustStrip, Work, Services, Process, About, Contact, ContactForm
│  │  ├─ project/               ← ProjectCard, ProjectArt, FlowDiagram, WorkflowShot (lightbox), VideoEmbed
│  │  ├─ layout/                ← Header, Footer, SEO, ThemeToggle
│  │  └─ ui/                    ← Button, Icon, Logo, SectionHeader, CtaBand
│  ├─ layouts/Base.astro        ← <head>, theme, scroll-reveal script
│  ├─ lib/                      ← helpers (assets detection, projects, links, OG images)
│  ├─ pages/                    ← routes: /, /projects/[slug], /404, /og/*.png, /robots.txt
│  └─ styles/global.css         ← design tokens (colors, fonts), light + dark
├─ api/contact.ts               ← contact form endpoint (Vercel Function). See section 10
├─ public/
│  ├─ cv/                       ← (add) Omar-Sheta-CV.pdf
│  ├─ workflows/                ← (add) <slug>.json  sanitized n8n exports
│  ├─ videos/                   ← (optional) <slug>.mp4 / <slug>.vtt
│  └─ favicon.svg, favicon.ico, icons, site.webmanifest
├─ scripts/
│  ├─ sanitize-workflows.mjs    ← secret scanner (runs automatically before build)
│  ├─ check-links.mjs           ← broken-link checker for dist/
│  └─ generate-icons.mjs        ← rebuilds favicons from public/favicon.svg
├─ n8n-workflows/               ← SEPARATE repo (ignored by this one). See section 9
├─ .github/workflows/deploy-pages.yml   ← GitHub Pages deploy (optional)
├─ vercel.json                  ← Vercel settings + security/cache headers
└─ TODO.md                      ← checklist of every placeholder to fill
```

---

## 3. Edit your info

Everything personal lives in **`src/config/site.ts`**: name, headline, email, LinkedIn, GitHub username, Calendly, availability, education, bio, skills and the tool logos. Change it there and it updates everywhere.

- **Calendly:** paste your link into `calendly: ''`. The "Book a call" buttons appear automatically.
- **GitHub username:** change `github.username` if it isn't `0marsheta`.
- **Tools strip:** edit the `tools` list. `icon` names come from [simple-icons](https://simpleicons.org) (e.g. `siN8n`). Leave `icon` out for a text-only badge.

Copy for the Services and Process sections is at the top of `src/components/home/Services.astro` and `Process.astro`.

---

## 4. Add or edit a project

**One file = one case study.** No code changes needed.

1. Copy `src/content/projects/ai-lead-management.md` to `src/content/projects/<your-slug>.md`.
   The file name becomes the URL: `/projects/<your-slug>`.
2. Edit the frontmatter (the part between `---` lines):

| Field | Required | What it is |
| --- | --- | --- |
| `title` | ✔ | Project name |
| `summary` | ✔ | One line: the business problem (card + SEO description) |
| `impact` | ✔ | One line: the business value. No invented numbers. |
| `metric` | | `{ value, label }`: only a real, measured number. Hidden if missing. |
| `order` | ✔ | Position on the home page (1 = first, shown large) |
| `draft` | | `true` = only visible in `npm run dev`, never deployed |
| `tags`, `tools` | ✔ | Short chips |
| `problem` | ✔ | Paragraphs for a non-technical manager (blank line = new paragraph) |
| `solution` | ✔ | List of `{ title, detail }` steps |
| `flow` | ✔ | List of `{ label, node, kind }` for the diagram. `kind`: `trigger · ai · logic · action · output · human` |
| `logic` | ✔ | List of `{ title, detail }`: prompts, validation, retries, error handling |
| `results` | ✔ | List of strings |
| `video` | | `{ provider: youtube \| loom \| mp4, id, title }`. Hidden if missing. |
| `githubPublished` | | `true` once the folder is on GitHub, to show "View on GitHub" |

You can use `` `code` `` and `**bold**` inside text fields.

3. Run `npm run dev` and open `/projects/<your-slug>`.

If you make a mistake (missing field, wrong `kind`), the dev server shows exactly which field is wrong.

**Hide an unfinished project:** set `draft: true`. You'll still see it locally with a "DRAFT" badge, but it is removed from the production build, the sitemap and the home page.

---

## 5. Replace placeholders

Every image, video and download is **detected automatically by file name**. If the file is missing, its section is hidden, or a generated diagram is shown instead. Drop the file in, rebuild, done.

| What | Put it here | Size / format |
| --- | --- | --- |
| Project cover | `src/assets/projects/<slug>/cover.png` | 1600×1000 |
| Full workflow screenshot (zoomable) | `src/assets/projects/<slug>/workflow.png` | at least 2400px wide |
| Video poster | `src/assets/projects/<slug>/poster.png` | 1920×1080 |
| Headshot | `src/assets/headshot.jpg` | square, at least 800×800 (JPG/PNG/WebP, not HEIC) |
| CV ("Download CV" buttons in About + Contact) | `public/cv/Omar-Sheta-CV.pdf` (any `.pdf` name works) | PDF, ideally under 2 MB |
| Workflow download | `public/workflows/<slug>.json` | sanitized n8n export |
| Demo video (YouTube/Loom) | `video:` in the project's `.md` | Unlisted YouTube ID or Loom share ID |
| Demo video (self-hosted) | `public/videos/<slug>.mp4` + `video: { provider: mp4, id: "<slug>.mp4" }` | H.264 MP4, 1080p, under ~15 MB |
| Captions for mp4 (optional) | `public/videos/<slug>.vtt` | WebVTT |

PNG, JPG and WebP all work. Astro converts them to WebP/AVIF at several sizes automatically, so export at full quality.

**Workflow JSON safety:** `npm run build` refuses to build if any file in `public/workflows/` contains API keys, credential IDs, webhook URLs, instance IDs or pinned data. See [section 9](#9-publish-the-n8n-workflows-repo).

👉 The complete list of what's still missing is in **[TODO.md](./TODO.md)**.

---

## 6. Deploy

**Primary host: Cloudflare (free plan) at https://omarsheta.com.**
- A Worker serves the static site from Cloudflare's network and runs `POST /api/contact`, which forwards to the n8n webhook.
- Every push to `main` is tested, built and deployed by `.github/workflows/deploy-cloudflare.yml`, with one-click rollback.
- Full guide: **[docs/DEPLOY-CLOUDFLARE.md](docs/DEPLOY-CLOUDFLARE.md)**.

Alternatives kept in the repo:
- a self-hosted Docker/VPS variant ([docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md), paused)
- Vercel, below ([docs/DEPLOY-VERCEL.md](docs/DEPLOY-VERCEL.md))

### Vercel (alternative)

Free, fast, and every push to GitHub redeploys automatically.

#### Step 1: Put the code on GitHub

1. Create a free account at [github.com](https://github.com) (if you don't have one).
2. Create a **new empty repository** named `portfolio` (no README, no .gitignore).
3. In a terminal inside this folder:

```bash
git init
git add .
git commit -m "Initial portfolio"
git branch -M main
git remote add origin https://github.com/0marsheta/portfolio.git
git push -u origin main
```

(Replace `0marsheta` with your GitHub username if different.)

#### Step 2: Import into Vercel

1. Go to [vercel.com](https://vercel.com) → **Sign up with GitHub**.
2. **Add New… → Project** → find `portfolio` → **Import**.
3. Vercel detects Astro automatically. Leave all settings as they are.
4. **Project name:** type `omar-sheta`. This gives you `https://omar-sheta.vercel.app` (if that name is taken, pick another, and see the note below).
5. Click **Deploy**. Wait about a minute and you're live.

From now on, every `git push` redeploys the site automatically.

> **Note on the URL:** Vercel tells the build your real domain automatically, so canonical links and the sitemap are always correct. Also update the fallback URL in `astro.config.mjs` and the portfolio links in `n8n-workflows/README.md` if your address differs.

---

## 7. Deploy to GitHub Pages (alternative)

The workflow is already in `.github/workflows/deploy-pages.yml`.

1. Push the code to GitHub (Step 1 above).
2. On GitHub: **repo → Settings → Pages → Build and deployment → Source: GitHub Actions**.
3. **Actions → Deploy to GitHub Pages → Run workflow**. It runs only when started by hand, so it never competes with the VPS.
4. Your site will be at `https://0marsheta.github.io/portfolio/`.

The workflow sets the `/portfolio` base path automatically. If you later use a custom domain on Pages, go to **Settings → Secrets and variables → Actions → Variables** and add `BASE_PATH` = `/` and `SITE_URL` = `https://yourdomain.com`.

> Use **one** host as your main link (the VPS) and share only that URL.

> ⚠️ **GitHub Pages can't run server code**, so the contact form can't send messages there. It shows a friendly error with your email address instead. Use the VPS (or Vercel) if you want the form to work.

---

## 8. Custom domain later

1. Buy a domain (e.g. Namecheap, Cloudflare).
2. Vercel → your project → **Settings → Domains → Add** and follow the DNS instructions.
3. Vercel → **Settings → Environment Variables** → add `SITE_URL` = `https://yourdomain.com` → redeploy.

---

## 9. Publish the n8n-workflows repo

The `n8n-workflows/` folder is a **separate repository** (this repo ignores it).

```bash
cd n8n-workflows
# 1. Export each workflow from n8n (⋯ → Download) into <project>/workflow.json
npm run fix      # auto-remove credential IDs, webhook IDs, instance ID, pinned data…
npm run check    # must say "Safe to publish."
# 2. Publish
git init && git add . && git commit -m "Add sanitized workflows"
git branch -M main
git remote add origin https://github.com/0marsheta/n8n-workflows.git
git push -u origin main
```

Then, for each project:

- copy the sanitized file to the portfolio: `public/workflows/<slug>.json` (enables the download button)
- set `githubPublished: true` in `src/content/projects/<slug>.md` (enables "View on GitHub")

Read `n8n-workflows/SECURITY.md` once. It explains what n8n exports can leak and what to do if a key ever gets published.

---

## 10. Contact form setup

Every "Hire me" and "Start a project" button scrolls to the contact form (`/#contact`). On case-study pages, "Start a project" also prefills the description with that project's name.

**How it works**

```
Browser form ──POST JSON──▶ /api/contact (api/contact.ts, run by server/server.mjs on the VPS or as a Vercel Function)
                               • validates every field (server is the source of truth)
                               • honeypot field + same-origin check + rate limit (5 per 10 min per IP)
                               • 20 KB body limit; waits up to 25 s for n8n (it saves + emails first, ~15 s)
                            ──POST + X-Webhook-Secret──▶ your n8n webhook ──▶ email to you
```

The n8n webhook URL and secret are **only** stored as server-side environment variables. They never appear in the page source.

**One-time setup (required for the form to deliver messages):**

1. In n8n, import `n8n-workflows/portfolio-contact-form/workflow.json` and follow its README (Header Auth credential, Gmail node, activate).
2. **VPS:** put both values in `/opt/portfolio/portfolio.env` on the server ([docs/DEPLOY-VPS.md](docs/DEPLOY-VPS.md) §5). **Vercel:** your project → **Settings → Environment Variables**, add for *Production* and *Preview*:

   | Name | Value |
   | --- | --- |
   | `CONTACT_WEBHOOK_URL` | the n8n webhook **Production URL** |
   | `CONTACT_WEBHOOK_SECRET` | a long random string (the same value as the n8n Header Auth credential) |

3. **VPS:** redeploy or restart the container. **Vercel:** Deployments → ⋯ → Redeploy (variables only apply to new deployments).
4. Send yourself a test message from the live site.

Until step 2 is done, the form shows "The contact form isn’t connected yet" with your email address as a fallback. Nothing breaks.

**Test it locally:** copy `.env.example` to `.env`, fill in the two `CONTACT_` values, and run `npm run dev`. The dev server runs the same `api/contact.ts` handler. `.env` is git-ignored.

**Change the fields or budget ranges:** edit `api/contact.ts` (server rules) **and** `src/components/home/ContactForm.astro` (form and client-side checks). Keep them in sync.

---

## 11. Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server with live reload |
| `npm run build` | Secret scan → type check → production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run verify` | Build + broken-link check (run before every deploy) |
| `npm run check` | TypeScript/Astro type check only |
| `npm run check:workflows` | Scan `public/workflows/` for secrets |
| `npm run check:links` | Check every internal link and #anchor in `dist/` |
| `npm run test:server` | VPS server tests: static files, path traversal, headers, contact API against a fake n8n |
| `npm run test:deploy` | `deploy/vps/deploy.sh` tests with stubbed Docker (auto-rollback, lockdown) |
| `npm run test:worker` | Cloudflare Worker tests: contact route, `CF-Connecting-IP`, spoofed headers, secrets from env |
| `npm run cf:dev` | Run the Worker + built site locally with `wrangler dev` (build first) |
| `npm run start:vps` | Run the production server on `dist/` locally (`PORT`, default 8080) |
| `npm run icons` | Regenerate favicons after editing `public/favicon.svg` |

---

## 12. Design system

- **Accent: warm coral `#FF6A4D`.** It nods to n8n's color family without copying it, and stands apart from the electric violet most AI sites use. It reads as warm and practical: "business systems", not "AI hype". Text variants keep WCAG AA contrast: `#FF7A5E` on dark (7.7:1) and `#C2401F` on light (4.9:1). Buttons use dark text on coral (6.9:1).
- **Type:** Geist (interface) and Geist Mono (labels, tags, code), self-hosted with the main font preloaded.
- **Surfaces:** near-black `#0B0B0D`, hairline borders, a subtle dot grid, and soft coral glows (CSS gradients, no blur filters).
- **Motion:** the hero node graph's "data pulses", scroll fade-ins, hover lifts and the diagram flow dots. All are CSS-only or a tiny observer script, animate cheap properties, and **turn off with `prefers-reduced-motion`**.
- All colors are CSS variables in `src/styles/global.css`. Change one line to retheme the whole site.

### Performance notes

- About 10 KB of JavaScript on the home page and under 5 KB on case studies, before compression (contact form, theme toggle, menu, scroll reveal, lightbox, video loading).
- The YouTube/Loom player loads only after a click, so the page stays fast.
- Images are converted to responsive WebP/AVIF at build time.
- Open Graph images (`/og/*.png`) are generated at build time for every project.
