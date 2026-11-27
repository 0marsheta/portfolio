---
# ─────────────────────────────────────────────────────────────
# CASE STUDY: AI Content Automation
# URL: /projects/ai-content-automation
# Built and tested on a self-hosted n8n 2.48 instance (14 automated checks + a real approval email).
#
# ASSETS:
#   TODO: src/assets/projects/ai-content-automation/cover.png     1600×1000
#   TODO: src/assets/projects/ai-content-automation/workflow.png  full canvas of "Content · Core", ≥2400px wide
#   TODO: src/assets/projects/ai-content-automation/poster.png    1920×1080
# ─────────────────────────────────────────────────────────────
title: AI Content Automation
summary: Posting consistently on several platforms takes hours of brainstorming, writing and reformatting every week.
impact: One brief becomes ideas and platform-ready drafts in minutes, and nothing is marked ready to publish without a human's approval.
order: 3
draft: false

# TODO: Add a REAL measured number, then uncomment:
# metric:
#   value: "[X] hrs"
#   label: "saved per week"

tags: [Content ops, Multi-platform, Human-in-the-loop]
tools: [n8n, OpenAI, Google Sheets, Gmail]

problem: |
  Businesses know they should post regularly, but every post needs an idea, a draft and a different format for LinkedIn, X, Instagram and short video. That work usually lands on someone who already has a full-time job.

  Fully automatic AI posting isn't the answer either. Without a review step, off-brand or inaccurate content goes out under the company's name.

solution:
  - title: Briefs and brand voice in one sheet
    detail: Topics, audience and goals live in a `Briefs` tab. Tone, audience, call-to-action, banned words and an example post live in a `Brand` tab that every prompt reads, so the voice is edited in one place.
  - title: Three angles, pick the best
    detail: The AI proposes three distinct angles for each brief and picks the one most likely to resonate. All three are kept for reference.
  - title: Platform-specific drafts
    detail: For the chosen angle, it writes a LinkedIn post, an X post, an Instagram caption and a 30–45-second video script (hook, scenes, CTA), only for the platforms the brief asks for.
  - title: Rules enforced in code
    detail: A Code node, not the model, enforces character limits (X ≤ 280), hashtag counts (Instagram ≤ 5), removes links and flags banned brand words, recording every change it made.
  - title: Human approval by email
    detail: Drafts are saved for review, then a Gmail **send-and-wait** email with Approve / Reject buttons pauses the workflow. Approved posts become `ready_to_publish`; rejected or expired ones never do.

flow:
  - { label: "Weekly brief pickup", node: "Schedule · Google Sheets", kind: trigger }
  - { label: "3 angles → best one", node: "Basic LLM Chain · OpenAI", kind: ai }
  - { label: "Drafts for 4 platforms", node: "Basic LLM Chain · OpenAI", kind: ai }
  - { label: "Enforce platform rules", node: "Code", kind: logic }
  - { label: "Approve or reject", node: "Gmail · Send and Wait", kind: human }
  - { label: "Ready to publish", node: "Google Sheets", kind: output }

logic:
  - title: Brand voice as data
    detail: The brand sheet is injected into both prompts. Changing the tone or adding a banned word takes effect on the next brief, with no workflow edits.
  - title: Model output is checked, not trusted
    detail: Both AI steps use strict JSON schemas with auto-repair on malformed output. Platform rules run in code afterwards, so a draft can't exceed a limit even if the model ignores the instructions.
  - title: Human-in-the-loop by design
    detail: The approval email shows every draft with its character count and any flags. There is no "auto-publish" path. If nobody responds within 48 hours, drafts are marked `expired`, not published.
  - title: Clear handoff to publishing
    detail: Output is a clean queue of approved posts per platform in Google Sheets, ready for a scheduler or the platform APIs. Publishing is intentionally a separate, deliberate step.

results:
  - Tested end to end with **14 automated checks** plus a real approval email, all passing.
  - One brief produced 3 angles and 4 platform drafts, every one within its platform's limit, with no links or banned words.
  - Approved briefs move to `ready_to_publish`, rejected ones to `rejected`, and the brief's status updates automatically.
  - Briefs without a topic are rejected with a clear error instead of generating filler.
  # TODO: Add measured results, e.g. "[X hours saved/week]", "[X] posts prepared per week".

# TODO: Add the demo video when ready:
# video:
#   provider: youtube
#   id: "YOUR_VIDEO_ID"
#   title: "AI Content Automation demo"

githubPublished: true
---
