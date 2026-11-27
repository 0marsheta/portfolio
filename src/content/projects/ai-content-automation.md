---
# ─────────────────────────────────────────────────────────────
# CASE STUDY: AI Content Automation
# URL: /projects/ai-content-automation
#
# TODO (review): DRAFT copy. Confirm the platforms, approval tool and
#   publishing method you actually used, and edit anything that differs.
#
# ASSETS:
#   TODO: src/assets/projects/ai-content-automation/cover.png     1600×1000
#   TODO: src/assets/projects/ai-content-automation/workflow.png  full n8n canvas, at least 2400px wide
#   TODO: src/assets/projects/ai-content-automation/poster.png    1920×1080
#   TODO: public/workflows/ai-content-automation.json             sanitized export
# ─────────────────────────────────────────────────────────────
title: AI Content Automation
summary: Posting consistently on several platforms takes hours of brainstorming, writing and reformatting every week.
impact: Ideas, scripts and platform-ready drafts are produced automatically, and nothing is published without a human’s approval.
order: 3
draft: false

# TODO: Add a REAL measured number, then uncomment:
# metric:
#   value: "[X] hrs"
#   label: "saved per week"

tags: [Content ops, Multi-platform, Human-in-the-loop]
tools: [n8n, OpenAI, Claude, Google Sheets, Telegram]

problem: |
  Businesses know they should post regularly, but every post needs an idea, a script or caption, and a different format for each platform. That work usually falls on someone who already has a full-time job.

  Fully automated AI posting isn’t the answer either. Without a review step, off-brand or inaccurate content can go live under the company’s name.

solution:
  - title: Start from a brief
    detail: Topics, audience and tone live in a simple Google Sheet. A schedule trigger, or a new row, starts the workflow.
  - title: Generate ideas
    detail: The AI proposes several angles per topic, based on the brand guidelines included in the prompt.
  - title: Write scripts and captions
    detail: For each chosen idea, the workflow writes a short-form video script and captions adapted to each platform’s length and style.
  - title: Human review and approval
    detail: Drafts are sent for review with **Approve / Edit / Reject** options. The workflow pauses until a person responds.
  - title: Prepare for publishing
    detail: Approved content is formatted per platform and saved with its status, ready to publish or to hand to a scheduler.

flow:
  - { label: "Brief or schedule", node: "Schedule · Sheets Trigger", kind: trigger }
  - { label: "Generate ideas", node: "AI Agent", kind: ai }
  - { label: "Write scripts & captions", node: "OpenAI · Claude", kind: ai }
  - { label: "Review & approve", node: "Send and Wait", kind: human }
  - { label: "Format per platform", node: "Code · Set", kind: logic }
  - { label: "Ready to publish", node: "Sheets · Platform APIs", kind: output }

logic:
  - title: Brand voice in the prompt
    detail: A reusable system prompt holds tone, banned words, audience and examples, so every draft starts on-brand and is easy to update in one place.
  - title: Human-in-the-loop by design
    detail: The approval step uses n8n’s wait-for-response pattern. Nothing moves to publishing without an explicit approval, and rejected drafts are logged with the reason.
  - title: Per-platform constraints
    detail: Character limits, hashtag rules and formatting are enforced in a Code node after generation, not left to the model.
  - title: Failure handling
    detail: Model calls retry on failure, and long-running approvals time out with a reminder instead of blocking the queue forever.

results:
  - A steady pipeline of on-brand drafts without starting from a blank page.
  - One brief turns into platform-specific versions automatically.
  - A person stays in control of everything that gets published.
  # TODO: Add measured results, e.g. "[X hours saved/week]", "[X] posts prepared per week".

# TODO: Add the demo video when ready:
# video:
#   provider: youtube
#   id: "YOUR_VIDEO_ID"
#   title: "AI Content Automation demo"

githubPublished: false
---
