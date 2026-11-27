# Deploying to Vercel: step by step

Everything in the code is ready. These steps need **your** accounts, so only you can do them. Total time: about 30 minutes.

Order matters: **A → B → C → D → E**. Each step says how to check it worked.

---

## A. Before you start (5 min)

1. On your PC, in the portfolio folder, make sure everything passes:
   ```powershell
   npm run verify
   ```
   Expected: `0 errors`, `No broken internal links`, `Safe to publish`.
2. Make sure the latest code is on GitHub (`git status` shows nothing to commit, and `git push` says "Everything up-to-date").

## B. Create the shared contact secret (5 min)

The website and n8n prove to each other that a message is real with one shared secret. **You** create it; never paste it into chat or commit it.

1. In PowerShell, generate a random 48-character secret:
   ```powershell
   -join ((48..57) + (65..90) + (97..122) | Get-Random -Count 48 | ForEach-Object { [char]$_ })
   ```
   Keep that window open (or put it in your password manager). You'll paste it twice: once in n8n, once in Vercel.
2. **n8n:** Credentials → **Create credential** → search **"Header Auth"** →
   - Name: `X-Webhook-Secret`
   - Value: *the secret*
   - Save it with the title `Portfolio webhook secret`.
3. Open the credential again. The URL ends with `/credentials/<ID>`. **Send me only that ID and the title.** I'll connect it to the two webhook workflows (Contact · Webhook and Store chat) and re-run the checks. *(Or select it yourself: open "[Portfolio] Contact · Webhook" → the first node → Credential → pick "Portfolio webhook secret" → Save.)*

## C. Turn on the contact webhook in n8n (2 min, after B)

Only after the credential is selected:

1. Open **[Portfolio] Contact · Webhook** → toggle **Active** (top right).
2. Click the first node → copy the **Production URL**. It looks like `https://vmi3593541.contaboserver.net/webhook/portfolio-contact`.
3. Check that it's protected (from PowerShell; no secret involved):
   ```powershell
   curl.exe -s -o NUL -w "%{http_code}`n" -X POST https://vmi3593541.contaboserver.net/webhook/portfolio-contact -H "Content-Type: application/json" -d "{}"
   ```
   Expected: **403** (no secret → refused). If you get 404, the workflow isn't active.

## D. Deploy to Vercel (10 min)

1. Go to **vercel.com** → **Sign up / Log in with GitHub**.
2. **Add New… → Project** → find **`0marsheta/portfolio`** → **Import**.
3. Settings on the import screen:
   - **Project name:** `omar-sheta` (gives `https://omar-sheta.vercel.app`; pick another if it's taken)
   - **Framework preset:** Astro (detected automatically). Leave the build command and output directory as they are.
   - **Environment Variables** → add both (they apply to Production *and* Preview):
     | Name | Value |
     | --- | --- |
     | `CONTACT_WEBHOOK_URL` | the Production URL from C.2 |
     | `CONTACT_WEBHOOK_SECRET` | the secret from B.1 |
4. Click **Deploy**. Wait about 1–2 minutes.
5. If the build fails with a Node.js version error: Project → **Settings → General → Node.js Version → 24.x** → Deployments → ⋯ → **Redeploy**.

## E. Check the live site (10 min)

Open your new URL (e.g. `https://omar-sheta.vercel.app`) **on your phone and your computer**:

- [ ] Home page loads in dark mode; the theme toggle switches to light and back
- [ ] Mobile menu opens and closes; every menu link scrolls to its section
- [ ] Each case study opens; **Download workflow JSON** and **View on GitHub** work
- [ ] **Download CV** downloads `Omar-Sheta-CV.pdf` (no phone number in it)
- [ ] **Contact form:** send a real message with your own email address
  - The success message appears
  - You receive "New project inquiry: …" in Gmail within a minute
  - A row with status `accepted` appears in the sheet **"Portfolio · Contact form & rate limits"** → Submissions
- [ ] Send 4 more messages quickly from the same email: the 4th is refused with "Too many messages in a short time" (rate limit working)
- [ ] Run **https://pagespeed.web.dev** on the home page and one case study
- [ ] Paste the URL into **https://www.linkedin.com/post-inspector/** to check the preview image

If the contact form says **"The contact form isn't connected yet"**, the environment variables are missing: add them (D.3), then Deployments → ⋯ → **Redeploy** (variables only apply to new deployments).

## F. After it's live

- Rebuild your CV with the site link, then commit and push:
  ```powershell
  $env:PORTFOLIO_URL="https://omar-sheta.vercel.app"; node scripts/cv/build-cv.mjs
  ```
- Update the `omar-sheta.vercel.app` links in `n8n-workflows/README.md` if your URL is different.
- Add the URL to LinkedIn, GitHub (profile → website) and Upwork.

## Rollback (if something looks wrong)

- **Website:** Vercel → Deployments → pick the previous good deployment → ⋯ → **Instant Rollback**.
- **Contact form:** in n8n, toggle **[Portfolio] Contact · Webhook** off. The site then shows "isn't connected yet" with your email address, so visitors can still reach you.
