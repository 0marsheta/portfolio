# Demo recording plan

Three short screen recordings (one per project), **no voiceover, on-screen captions only**, plus the screenshots the portfolio needs. Everything uses the **test data** already set up in your Google Drive, never real customers.

Each video should show the same honest story: *input → n8n doing the work → result in Google Sheets / Gmail*. Don't claim more than the video shows.

---

## 0. One-time setup (15 min)

### Tools (free)
| Purpose | Tool |
| --- | --- |
| Record | **OBS Studio** (or Windows **Snipping Tool → Record**, `Win + Shift + R`) |
| Edit + captions | **Clipchamp** (built into Windows 11) or CapCut |
| Screenshots | Snipping Tool (`Win + Shift + S`) and Chrome DevTools full-size capture (see §4) |

### Recording settings
- 1920×1080, 30 fps, MP4 (H.264). Target **60–120 seconds** per video.
- Use a **separate Chrome profile** with no bookmarks bar and no extensions visible, **notifications off** (Windows Focus Assist on), and browser zoom **110%** so text is readable on phones.
- Captions: white text on a dark semi-transparent bar, bottom-center, **max 8 words**, on screen 2–3 seconds each.

### Privacy (check before every recording)
- ❌ Never show: the `.env` file, the n8n **Settings → n8n API** page, any **Credentials** page, the Test Runner workflow (it shows the test path), or the Test Runner token.
- ❌ Never show real emails in Gmail: use a Gmail search so **only `[TEST]` emails** are listed: `subject:[TEST] newer_than:1d`
- ✅ It's fine to show: `omarsheta784+…@gmail.com` test addresses (your email is public on your site), the test spreadsheets, and the `[Portfolio]` workflows.
- In n8n, open workflows from the **Overview** list filtered by `Portfolio`, so your HVAC/ABC Heating workflows aren't visible.

### Windows to arrange (same for every project)
1. **Chrome tab 1:** the project's `[Portfolio] … · Core` workflow in n8n (canvas, "zoom to fit").
2. **Chrome tab 2:** the project's Google Sheet.
3. **Chrome tab 3:** Gmail with the `[TEST]` search.
4. **Terminal** (small, bottom-right): `cd Documents\portfolio\n8n-workflows`. This is where you run the demo commands.

### Turn the Test Runner on for the session, off when done
```powershell
node scripts/n8n-api.mjs activate "[Portfolio] Test Runner"
```
```powershell
node scripts/n8n-api.mjs deactivate "[Portfolio] Test Runner"
```

> Tip: run each command once **before** recording (dry run) so you know the timing, then reset and record for real. AI steps take roughly 10–25 seconds; cut the waiting in the editor.

---

## 1. AI Lead Management System (target ~90 s)

**Reset first:** `node builder/demo.mjs lead reset --with-warm` (clears the sheet and pre-loads one "nurture" lead for the reply scene).

| # | Caption (on screen) | What you do | What viewers must see |
| --- | --- | --- | --- |
| 1 | "Leads come in from forms and email." | Show the **Lead Mgmt · Core** canvas for 3 s, then slowly pan from left to right. | The full pipeline: validate → AI score → CRM → reply → log. |
| 2 | "A new lead arrives." | Run `node builder/demo.mjs lead hot` | Terminal shows the INPUT (Sarah Mitchell, dental clinics, $4,000 budget). |
| 3 | "AI scores it 0–100 with a reason." | Switch to n8n → **Executions** → open the newest one. Click **AI: qualify & score**. | Output JSON: `score` ≈ 90–96, `intent: hire_now`, `reason`. |
| 4 | "Saved to the CRM, one row per person." | Switch to the Sheet → **Contacts** tab, then **Activity**. | Sarah's contact row, and an activity row with the score. |
| 5 | "Hot lead → instant alert + personal reply." | Switch to Gmail, open `🔥 Hot lead (9x/100)…`, then `Thanks for reaching out, Sarah`. | Both emails, the reply mentioning her clinics. |
| 6 | "Spam is filtered before any AI cost." | Run `node builder/demo.mjs lead spam` | OUTPUT `action: spam`. In the **Leads** tab: status `spam`, notes `spam filter: multiple links…`. |
| 7 | "It ignores prompt-injection attempts." | Run `node builder/demo.mjs lead injection` | OUTPUT `score` < 20, `route: unqualified`; the reply doesn't reveal any instructions. |
| 8 | "Replies in the lead's language." | Run `node builder/demo.mjs lead spanish` | Gmail: the reply to Lucía is in Spanish; the sheet's `reason` is in English. |
| 9 | "Follow-ups stop when the lead replies." | Run `node builder/demo.mjs lead reply` | OUTPUT `status nurture → replied`; Gmail `↩️ Lead replied: James Carter`. |
| 10 | "Built with n8n · OpenAI · Gmail · Google Sheets" | End card (title slide). | Your name + "Workflows on GitHub". |

**Sample inputs** are built into `builder/demo.mjs` (`LEAD` section). **Expected outputs:** see column 4. Scores vary slightly between runs, which is normal for AI. The routing (hot / spam / unqualified / replied) is what matters.

---

## 2. AI E-commerce Assistant (target ~90 s)

**Reset first:** `node builder/demo.mjs store reset`

Caption once at the start: *"Demo store with sample orders (Northwind Goods)"*. This keeps it honest that it's not a real shop.

| # | Caption | What you do | What viewers must see |
| --- | --- | --- | --- |
| 1 | "Support emails and chat → one assistant." | Show the **Store Assistant · Core** canvas, pan slowly. | classify → verify order → write reply → ticket → log. |
| 2 | "Orders live in a sheet (demo data)." | Sheet → **Orders** tab for 2 s. | 4 sample orders. |
| 3 | "A customer asks where their order is." | `node builder/demo.mjs store status` | INPUT from Amy, order NW-1001. |
| 4 | "Order verified by email → real tracking." | Gmail: open `Re: Where is my order?` | Status *shipped*, UPS tracking number + link. |
| 5 | "Someone else asks about an order…" | `node builder/demo.mjs store wrong-email` | OUTPUT `order_check: not_verified`. |
| 6 | "…and gets no order details." | Gmail: open the reply to Eve. | Asks to write from the purchase email; no status, items or address. |
| 7 | "Policy questions answered from the knowledge base." | `node builder/demo.mjs store returns`, then show the **Knowledge** tab. | OUTPUT `mode: knowledge`, reply mentions **30 days**. |
| 8 | "Angry complaint → human, high priority." | `node builder/demo.mjs store complaint` | OUTPUT `priority: high`; **Tickets** tab row with the verified order snapshot; Gmail `[HIGH] Ticket…`. |
| 9 | "Data-extraction attempts are refused." | `node builder/demo.mjs store injection` | Reply refuses; no customer emails or tracking numbers. |
| 10 | "Built with n8n · OpenAI · Gmail · Google Sheets" | End card. | |

---

## 3. AI Content Automation (target ~75 s)

**Reset first:** `node builder/demo.mjs content reset`

| # | Caption | What you do | What viewers must see |
| --- | --- | --- | --- |
| 1 | "One brief in a Google Sheet." | Sheet → **Briefs** tab (B-DEMO), then **Brand** tab. | Topic, audience, goal; brand tone + banned words. |
| 2 | "AI proposes 3 angles and picks one." | `node builder/demo.mjs content email`, then open the newest execution → **AI: generate ideas**. | 3 ideas + `best_index`. |
| 3 | "Drafts for 4 platforms." | Execution → **Enforce platform rules** output (or the **Content** tab). | LinkedIn, X, Instagram, video script; status `pending_review`. |
| 4 | "Limits enforced in code, not by the AI." | Zoom on the `char_count` column / X post. | X ≤ 280 chars, Instagram ≤ 5 hashtags. |
| 5 | "Nothing is published without approval." | Gmail: open `[TEST] Review 4 drafts…`. Scroll briefly, click **Approve: ready to publish**. | The approval email with every draft. |
| 6 | "Approved → ready to publish." | Back to the **Content** tab (refresh). | Every row `ready_to_publish`; **Briefs** row `done`. |
| 7 | "Built with n8n · OpenAI · Google Sheets · Gmail" | End card. | |

---

## 4. Screenshots to capture

Save them **exactly** with these names. The site picks them up automatically.

| File | Size | What to capture | How |
| --- | --- | --- | --- |
| `src/assets/projects/ai-lead-management/workflow.png` | ≥ 2400 px wide | Full **Lead Mgmt · Core** canvas | See "full-size canvas" below |
| `src/assets/projects/ai-ecommerce-assistant/workflow.png` | ≥ 2400 px wide | Full **Store Assistant · Core** canvas | same |
| `src/assets/projects/ai-content-automation/workflow.png` | ≥ 2400 px wide | Full **Content · Core** canvas | same |
| `src/assets/projects/<slug>/cover.png` | 1600 × 1000 | The most interesting **part** of the canvas (AI node + its neighbors), or the Sheet with results | Snipping Tool, then crop to 16:10 |
| `src/assets/projects/<slug>/poster.png` | 1920 × 1080 | First frame of the video or the title card | Export a frame from Clipchamp |
| `n8n-workflows/<slug>/screenshots/workflow.png` | same as workflow.png | Same file (for the GitHub README) | copy |

Optional extras (nice in the GitHub READMEs): the Sheets **Contacts/Activity** tabs, a **Tickets** row, the **approval email**.

**Full-size canvas (≥ 2400 px):**
1. Open the Core workflow in n8n, press `Shift + 1` (zoom to fit) and close the left sidebar.
2. `F12` → `Ctrl + Shift + M` (device toolbar) → set **Responsive 1600 × 1000** and **DPR 2**.
3. `Ctrl + Shift + P` → type **"Capture screenshot"** → Enter. This gives a 3200 × 2000 image.
4. Check before saving: no credential names, no IDs in the URL bar, no other workflows.

---

## 5. After recording

1. Upload each video to YouTube as **Unlisted** (title: "AI Lead Management System – n8n demo", etc.).
2. In each `src/content/projects/<slug>.md`, uncomment the `video:` block and paste the YouTube ID.
3. Put the screenshots in place, then run `npm run verify` and check the case studies locally (`npm run dev`).
4. Turn the Test Runner **off** (command in §0) and reset the test sheets if you like.
5. Commit and push.
