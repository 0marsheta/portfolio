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
- [ ] Update the fallback site URL in `astro.config.mjs` if your Vercel address isn't `omar-sheta.vercel.app`

## 2. Site-wide files

- [ ] `src/assets/headshot.jpg`: square, at least 800×800, professional, neutral background (until then an "OS" monogram shows). JPG/PNG/WebP only, not iPhone HEIC.
- [ ] `public/cv/Omar-Sheta-CV.pdf` → shows the "Download CV" buttons. Remove your phone number and home address first: the file is public.
- [ ] Confirm https://www.linkedin.com/in/0mar-sheta opens **your** profile
- [ ] GitHub profile: add your name, a one-line bio and your portfolio URL (Settings → Public profile)

## 3. Case studies (repeat for each project)

Slugs: `ai-lead-management`, `ai-ecommerce-assistant`, `ai-content-automation`

### Copy: `src/content/projects/<slug>.md`
- [ ] Read every line of the draft and correct anything that doesn't match what you built
- [ ] Confirm exact **tools** (which CRM, store platform, approval channel, AI model)
- [ ] Check that every item in `logic` (retries, validation, error workflow…) really exists in your workflow
- [ ] Add a real **metric** once measured (uncomment the `metric:` block), e.g. `[X hours saved/week]`
- [ ] Add measured **results** (see the `# TODO` comment under `results`)

### Images: `src/assets/projects/<slug>/`
- [ ] `cover.png`: 1600×1000, clean view of the canvas or a result screen (until then a generated diagram is shown)
- [ ] `workflow.png`: full n8n canvas, at least 2400px wide (shows the zoomable screenshot)
- [ ] `poster.png`: 1920×1080 video poster (only needed with a video)

### Demo video
- [ ] Record the screen (no voiceover, on-screen captions only), 1080p, 1–3 minutes
- [ ] Upload as **Unlisted** on YouTube (or Loom), then fill in the `video:` block in the `.md` file
      *or* put `public/videos/<slug>.mp4` and use `provider: mp4`

### Workflow files
- [ ] Export from n8n → `n8n-workflows/<slug>/workflow.json`
- [ ] `cd n8n-workflows && npm run fix && npm run check` → must say **Safe to publish**
- [ ] Copy the sanitized file to `public/workflows/<slug>.json` → shows "Download workflow JSON"
- [ ] `n8n-workflows/<slug>/screenshots/workflow.png` (blur any personal data)
- [ ] Review `n8n-workflows/<slug>/README.md` and resolve its `<!-- TODO -->` notes
- [ ] After pushing to GitHub: set `githubPublished: true` → shows "View on GitHub"

## 4. n8n-workflows repo

- [ ] Replace the portfolio URLs in `n8n-workflows/README.md` with your real URL
- [x] Create the GitHub repo `n8n-workflows` and push (see README section 9)

## 5. Contact form (required for messages to reach you)

- [ ] Import `n8n-workflows/portfolio-contact-form/workflow.json` into n8n and follow its README
- [ ] Vercel → Settings → Environment Variables: add `CONTACT_WEBHOOK_URL` and `CONTACT_WEBHOOK_SECRET`
- [ ] Redeploy, then send a test message from the live site and confirm the email arrives

## 6. Launch

- [ ] `npm run verify` passes
- [ ] Deploy to Vercel (README section 6)
- [ ] Open the live site on your phone, test light/dark, menu, links
- [ ] Run [PageSpeed Insights](https://pagespeed.web.dev/) on the live home page and one case study
- [ ] Paste the URL into LinkedIn's [Post Inspector](https://www.linkedin.com/post-inspector/) to check the preview image
- [ ] Add the URL to your LinkedIn profile, GitHub profile, Upwork and CV
