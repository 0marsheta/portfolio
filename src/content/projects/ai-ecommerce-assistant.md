---
# ─────────────────────────────────────────────────────────────
# CASE STUDY: AI E-commerce Assistant
# URL: /projects/ai-ecommerce-assistant
#
# TODO (review): DRAFT copy. Confirm the store platform, channels and
#   helpdesk tools you actually used, and edit anything that differs.
#
# ASSETS:
#   TODO: src/assets/projects/ai-ecommerce-assistant/cover.png     1600×1000
#   TODO: src/assets/projects/ai-ecommerce-assistant/workflow.png  full n8n canvas, at least 2400px wide
#   TODO: src/assets/projects/ai-ecommerce-assistant/poster.png    1920×1080
#   TODO: public/workflows/ai-ecommerce-assistant.json             sanitized export
# ─────────────────────────────────────────────────────────────
title: AI E-commerce Assistant
summary: Support teams spend most of their day answering “where is my order?” while real complaints wait in the same queue.
impact: Routine questions get answered instantly with live order data, and complaints reach the right person with context.
order: 2
draft: false

# TODO: Add a REAL measured number, then uncomment:
# metric:
#   value: "[X%]"
#   label: "of tickets resolved without a human"

tags: [Customer support, Order tracking, Classification, Routing]
tools: [n8n, OpenAI, Store API, WhatsApp Cloud API, Gmail, Google Sheets]

problem: |
  Online stores receive the same questions again and again: order status, delivery times, returns. Each one is quick on its own, but together they take up most of a support agent’s day.

  Real problems like damaged items, wrong orders and refund requests sit in the same queue as simple questions. They wait just as long, and frustrated customers get more frustrated.

solution:
  - title: One entry point for messages
    detail: Customer messages from email and WhatsApp arrive through one webhook-based pipeline, tagged with their channel and customer details.
  - title: Classify every message
    detail: An AI classifier labels each message by intent (order status, product question, return, complaint) and by sentiment and urgency, returned as structured data.
  - title: Answer order questions with real data
    detail: For order-status questions, the workflow looks up the order in the store’s API and replies with the actual status and tracking link. It never guesses.
  - title: Draft helpful replies
    detail: General questions are answered from a small, approved knowledge base (policies, shipping, returns), so the assistant stays on-brand and accurate.
  - title: Route complaints to a human
    detail: Complaints and low-confidence cases skip the bot entirely. They go to the support team with a summary, the order details and a suggested priority.
  - title: Log everything
    detail: Every conversation, label and action is logged to a sheet for review and reporting.

flow:
  - { label: "Customer message", node: "Webhook · Gmail Trigger", kind: trigger }
  - { label: "Classify intent & urgency", node: "AI Agent · Output Parser", kind: ai }
  - { label: "Route by intent", node: "Switch", kind: logic }
  - { label: "Look up order", node: "HTTP Request", kind: action }
  - { label: "Escalate complaints", node: "Gmail · Slack", kind: human }
  - { label: "Send reply & log", node: "WhatsApp · Sheets", kind: output }

logic:
  - title: Grounded answers, not guesses
    detail: The reply prompt only receives verified data (order record, approved policy text). It is instructed to say “I’ll connect you with the team” whenever the answer isn’t in that data.
  - title: Confidence threshold
    detail: The classifier returns a `confidence` value. Anything below the threshold, and anything labeled as a complaint, is sent to a human. Safe by default.
  - title: Order lookup safety
    detail: Order numbers are validated and matched to the sender’s email or phone before any order details are shared, so one customer never sees another customer’s order.
  - title: Retries and fallbacks
    detail: Store API and AI calls retry with backoff. If they still fail, the customer gets a polite holding message and the case is escalated instead of being dropped.

results:
  - Repetitive order-status questions are answered automatically with live order data.
  - Complaints reach a person sooner, with a summary and order context already attached.
  - The support team spends its time on conversations that actually need a human.
  # TODO: Add measured results, e.g. "[X] tickets/week handled automatically", "[X hours saved/week]".

# TODO: Add the demo video when ready:
# video:
#   provider: youtube
#   id: "YOUR_VIDEO_ID"
#   title: "AI E-commerce Assistant demo"

githubPublished: false
---
