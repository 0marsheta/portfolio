# Placeholder checklist

Everything below is either hidden on the live site until you add it, or is draft copy for you to review.
Nothing fake is shown publicly: no invented clients, testimonials or numbers.

Tick items off as you go. Run `npm run verify` after each batch.

## 1. Personal info: `src/config/site.ts`

- [ ] Review the **hero headline and subheadline** (they're your main pitch)
- [ ] Review the **bio** (2 paragraphs, draft)
- [ ] Review **skills** groups. Remove anything you wouldn't be comfortable being interviewed on.
- [ ] Confirm **GitHub username** (`0marsheta`)
- [ ] Add **Calendly** link → shows "Book a call" buttons (optional)
- [ ] Add **Upwork** URL (optional)
- [ ] Review the **tools strip**. Keep only tools you've actually used.
- [x] Site URL is https://omarsheta.com (fallback in `astro.config.mjs`, set by the Cloudflare workflow)

## 2. Site-wide files

- [x] `src/assets/headshot.jpg`: square, at least 800×800, professional, neutral background (until then an "OS" monogram shows). JPG/PNG/WebP only, not iPhone HEIC.
- [x] `public/cv/Omar-Sheta-CV.pdf` → shows the "Download CV" buttons. Remove your phone number and home address first: the file is public.
- [ ] Confirm https://www.linkedin.com/in/0mar-sheta opens **your** profile
- [ ] GitHub profile: add your name, a one-line bio and your portfolio URL (Settings → Public profile)

## 3. Case studies (repeat for each project)

Slugs: `ai-lead-management`, `ai-ecommerce-assistant`, `ai-content-automation`

### Copy: `src/content/projects/<slug>.md`
- [x] Copy rewritten from the tested builds (tools, flow, logic and results match what runs on your n8n)
- [ ] Read each case study once and adjust wording to your voice
- [ ] Add a real **metric** once a client uses it (uncomment the `metric:` block), e.g. `[X hours saved/week]`

### Images: `src/assets/projects/<slug>/` (screenshot the "[Portfolio] … · Core" workflow in n8n)
- [ ] `cover.png`: 1600×1000, clean crop of the canvas (until then a generated diagram is shown)
- [ ] `workflow.png`: full n8n canvas, at least 2400px wide (shows the zoomable screenshot)
- [ ] `poster.png`: 1920×1080 video poster (only needed with a video)
- [ ] Same `workflow.png` into `n8n-workflows/<slug>/screenshots/`

### Demo video (no voiceover, on-screen captions)
- [ ] Record each project running with the test data (the test sheets are in your Google Drive)
- [ ] Upload as **Unlisted** on YouTube (or Loom), then fill in the `video:` block in the `.md` file

### Workflow files
- [x] Built, tested and pushed to `n8n-workflows/<slug>/` (sanitized)
- [x] Core workflow copied to `public/workflows/<slug>.json` → "Download workflow JSON" is live
- [x] `githubPublished: true` → "View on GitHub" is live

## 3b. n8n go-live (only when you want them running for real)

- [ ] **Telegram (optional):** revoke the token you pasted in chat (@BotFather → `/revoke`), create a "Telegram API" credential in n8n with the new token, send me its name + ID
- [ ] **Lead intake:** create a Gmail label `portfolio-leads` + a filter that applies it, then turn on "[Portfolio] Lead Mgmt · Intake" and "· Follow-up Schedule"
- [ ] **Store intake:** Gmail label `portfolio-support`, then turn on "[Portfolio] Store Assistant · Intake"
- [ ] **Content:** add briefs (status `new`) to the content sheet, then turn on "[Portfolio] Content · Weekly Briefs"
- [ ] **HubSpot (later):** once you have a company website, follow `n8n-workflows/ai-lead-management/README.md` → "Switching the CRM to HubSpot"
- [ ] When finished testing: switch off "[Portfolio] Test Runner" and delete the n8n API key (Settings → n8n API)

## 4. n8n-workflows repo

- [x] Portfolio URLs in `n8n-workflows/README.md` and the project READMEs now point to https://omarsheta.com
- [x] Create the GitHub repo `n8n-workflows` and push (see README section 9)

## 5. Contact form (required for messages to reach you)

- [ ] Import `n8n-workflows/portfolio-contact-form/workflow.json` into n8n and follow its README
- [ ] Vercel → Settings → Environment Variables: add `CONTACT_WEBHOOK_URL` and `CONTACT_WEBHOOK_SECRET`
- [ ] Redeploy, then send a test message from the live site and confirm the email arrives

## 6. Launch

- [ ] `npm run verify` passes
- [x] Deployed to Cloudflare at https://omarsheta.com (automatic deploys from GitHub; docs/DEPLOY-CLOUDFLARE.md)
- [ ] Open the live site on your phone, test light/dark, menu, links
- [ ] Run [PageSpeed Insights](https://pagespeed.web.dev/) on the live home page and one case study
- [ ] Paste the URL into LinkedIn's [Post Inspector](https://www.linkedin.com/post-inspector/) to check the preview image
- [ ] Add https://omarsheta.com to your LinkedIn profile, GitHub profile and Upwork (the CV already has it)
