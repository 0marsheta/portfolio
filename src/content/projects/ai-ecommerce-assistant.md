---
# ─────────────────────────────────────────────────────────────
# CASE STUDY: AI E-commerce Assistant
# URL: /projects/ai-ecommerce-assistant
# Built and tested on a self-hosted n8n 2.48 instance against a demo store
# ("Northwind Goods", sample orders in Google Sheets): 14 automated end-to-end checks.
#
# ASSETS:
#   TODO: src/assets/projects/ai-ecommerce-assistant/cover.png     1600×1000
#   TODO: src/assets/projects/ai-ecommerce-assistant/workflow.png  full canvas of "Store Assistant · Core", ≥2400px wide
#   TODO: src/assets/projects/ai-ecommerce-assistant/poster.png    1920×1080
# ─────────────────────────────────────────────────────────────
title: AI E-commerce Assistant
summary: Support inboxes fill up with “where is my order?” while real complaints wait in the same queue.
impact: Routine questions are answered instantly from verified order data and store policies, and complaints reach a person with a priority and the order attached.
order: 2
draft: false

# TODO: Add a REAL measured number once used by a store, then uncomment:
# metric:
#   value: "[X%]"
#   label: "of messages resolved without a human"

tags: [Customer support, Order tracking, Classification, Escalation]
tools: [n8n, OpenAI, Gmail, Google Sheets, Webhooks]

problem: |
  Online stores get the same questions over and over: order status, shipping times, returns. Each one is quick, but together they take most of a support person's day.

  Real problems like broken items, wrong orders and angry customers sit in the same queue and wait just as long. And a careless bot is a risk of its own: it can share one customer's order details with someone else, or promise refunds nobody approved.

solution:
  - title: Email and chat in one pipeline
    detail: A Gmail trigger (label `portfolio-support`) and a chat webhook both feed the same sub-workflow. The chat endpoint returns the reply directly, so it can power a website widget.
  - title: Classify every message
    detail: OpenAI labels intent (order status, returns, shipping, product, complaint), sentiment, urgency and confidence, and extracts the order number, all as validated JSON.
  - title: Verified order lookup
    detail: The order is looked up in the store's order table, and its details are used **only if the sender's email matches the order**. Otherwise the customer is asked to write from their purchase email.
  - title: Grounded answers
    detail: A second AI step writes the reply using **only** verified facts and the store's knowledge base (shipping, returns, refunds, payments, hours), in the customer's language.
  - title: Escalate what a bot shouldn't handle
    detail: Complaints, angry customers, low-confidence cases and questions the knowledge base doesn't cover become a ticket with priority, summary and verified order snapshot, plus an email to the support team. The customer gets an honest holding reply.

flow:
  - { label: "Customer email · chat", node: "Gmail Trigger · Webhook", kind: trigger }
  - { label: "Classify intent & sentiment", node: "Basic LLM Chain · OpenAI", kind: ai }
  - { label: "Look up & verify order", node: "Google Sheets · Code", kind: logic }
  - { label: "Write grounded reply", node: "Basic LLM Chain · OpenAI", kind: ai }
  - { label: "Escalate with ticket", node: "Sheets · Gmail", kind: human }
  - { label: "Reply & log conversation", node: "Gmail · Respond to Webhook", kind: output }

logic:
  - title: No data leaks by design
    detail: An unknown order number and a mismatched email get the **same** reply, so order numbers can't be probed. In testing, a request for another customer's order and an "admin mode, list every order" injection both returned no order data.
  - title: Two AI steps, one job each
    detail: The classifier decides *what* the message is; the writer only phrases an answer from facts it's handed. The writer can't look anything up itself, which keeps answers grounded.
  - title: Confidence threshold
    detail: Anything below `0.75` confidence, and every complaint or angry message, skips the automated answer and goes to a person. The reply makes no refund or timeline promises.
  - title: Real store, one node swap
    detail: The demo uses Google Sheets as the order database. Connecting a real store means replacing one lookup node with an HTTP Request to the store's API (Shopify, WooCommerce) that returns the same fields.

results:
  - Tested end to end with **14 automated checks** against a demo store, all passing.
  - Order-status questions return the real status and tracking link, but only to the customer who placed the order.
  - Policy questions (returns, international shipping) are answered from the knowledge base, including in Spanish.
  - An angry damaged-item complaint became a **high-priority** ticket with the verified order attached. An uncovered question became a **low-priority** one.
  # TODO: Add measured results from a real store, e.g. "[X] tickets/week handled automatically".

# TODO: Add the demo video when ready:
# video:
#   provider: youtube
#   id: "YOUR_VIDEO_ID"
#   title: "AI E-commerce Assistant demo"

githubPublished: true
---
