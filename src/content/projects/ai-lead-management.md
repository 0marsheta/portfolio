---
# ─────────────────────────────────────────────────────────────
# CASE STUDY: AI Lead Management System
# The file name (ai-lead-management) is the URL: /projects/ai-lead-management
#
# TODO (review): This is a DRAFT written for you. Read every line and
#   change anything that doesn't match exactly what you built.
#   Confirm the exact tools (CRM, model, channels) you used.
#
# ASSETS (drop files in, no code changes needed):
#   TODO: src/assets/projects/ai-lead-management/cover.png     1600×1000 · clean crop of the n8n canvas or a results view
#   TODO: src/assets/projects/ai-lead-management/workflow.png  full n8n canvas, at least 2400px wide (zoomable)
#   TODO: src/assets/projects/ai-lead-management/poster.png    1920×1080 · first frame of the demo video
#   TODO: public/workflows/ai-lead-management.json             sanitized export (run: npm run check:workflows)
# ─────────────────────────────────────────────────────────────
title: AI Lead Management System
summary: Leads arrive from forms, WhatsApp and email, and too many wait hours for a reply or slip through the cracks.
impact: Every lead is captured, scored and answered automatically, and the team follows up on the best ones first.
order: 1
draft: false

# TODO: Add a REAL measured number when you have one, then uncomment:
# metric:
#   value: "[X] min"
#   label: "average time to first reply"

tags: [Lead capture, AI scoring, CRM, Nurturing]
tools: [n8n, OpenAI, WhatsApp Cloud API, Gmail, Google Sheets, CRM]

problem: |
  Small sales teams get leads from several places at once: the website form, WhatsApp messages and email. Someone has to check each inbox, copy details into the CRM, decide who is worth calling, and send a reply.

  When that work is manual, response times depend on who is online. Hot leads go cold while they wait, details get lost between tools, and follow-ups are forgotten after the first message.

solution:
  - title: Capture from every channel
    detail: A webhook receives website form submissions, and dedicated triggers listen for new WhatsApp messages and emails. All three feed one pipeline.
  - title: Clean and deduplicate
    detail: Each lead is normalized into one standard format (name, contact, source, message). Existing contacts are matched by email or phone so the same person is never created twice.
  - title: Enrich and qualify with AI
    detail: An AI agent reads the message, extracts intent, budget and urgency signals, and returns a **0–100 score** with a short reason, as structured JSON.
  - title: Route by score
    detail: High-scoring leads trigger an instant alert to the sales owner. Others go into an automated nurture sequence.
  - title: Reply and update the CRM
    detail: The lead gets a personalized acknowledgment on the same channel they used, and the CRM record is created or updated with the score, reason and source.
  - title: Follow up automatically
    detail: Timed follow-ups go out if the lead hasn't replied, and stop as soon as they respond or are marked as handled.

flow:
  - { label: "Form · WhatsApp · Email", node: "Webhook + Triggers", kind: trigger }
  - { label: "Normalize & dedupe", node: "Set · Code", kind: logic }
  - { label: "Qualify & score", node: "AI Agent", kind: ai }
  - { label: "Route by score", node: "Switch", kind: logic }
  - { label: "Update CRM", node: "HTTP Request", kind: action }
  - { label: "Reply & nurture", node: "Gmail · WhatsApp · Wait", kind: output }

logic:
  - title: Prompt design for scoring
    detail: The agent gets a fixed rubric (fit, intent, urgency) and must answer with a strict JSON schema (`score`, `reason`, `intent`, `next_action`). A Structured Output Parser rejects anything that doesn't match, so the CRM never receives free-form text.
  - title: Data validation
    detail: Emails and phone numbers are validated and formatted before any AI call. Empty or spam-like submissions are filtered out early, which also keeps API costs down.
  - title: Error handling and retries
    detail: External calls (AI, CRM, messaging) use retry-on-fail with backoff. A dedicated Error Workflow logs failures with the lead ID and notifies me, so no lead is silently dropped.
  - title: Idempotency
    detail: Each lead gets a unique key from its source and contact details. If a webhook fires twice, the second run is recognized and skipped.

results:
  - Leads from all three channels land in one place, in one format.
  - Every lead receives a reply automatically, without anyone watching the inbox.
  - The sales team sees a score and a one-line reason, so they call the best leads first.
  - Follow-ups happen on schedule instead of depending on memory.
  # TODO: Add measured results when you have them, e.g. "[X hours saved/week]" or "[X%] fewer missed leads".

# TODO: Add the demo video when ready (the section stays hidden until then):
# video:
#   provider: youtube        # youtube | loom | mp4
#   id: "YOUR_VIDEO_ID"      # mp4 → "ai-lead-management.mp4" in public/videos/
#   title: "AI Lead Management System demo"

# TODO: Set to true after pushing this folder to your n8n-workflows GitHub repo.
githubPublished: false
---
