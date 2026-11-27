/**
 * CV content: single source for the public and private PDFs.
 * Rules: only features that are built and tested; no clients, no business results,
 * projects clearly labeled as personal projects tested with sample data.
 * The phone number is NOT here. It lives in private/cv.local.json (git-ignored).
 */
export const CV = {
  name: 'Omar Sameh Sheta',
  title: 'AI Automation Developer (n8n · LLMs · APIs) | AI & Data Science Student',
  location: 'Egypt',
  email: 'omarsheta784@gmail.com',
  links: [
    { label: 'linkedin.com/in/0mar-sheta', href: 'https://www.linkedin.com/in/0mar-sheta' },
    { label: 'github.com/0marsheta', href: 'https://github.com/0marsheta' },
    // Added automatically once PORTFOLIO_URL is set (after the site is deployed):
  ],
  summary:
    'AI and Data Science undergraduate who builds AI automations in n8n. Designed, built and tested three end-to-end personal projects (lead management, e-commerce support and content automation) on a self-hosted n8n instance with OpenAI, Gmail and Google Sheets, each verified with an automated end-to-end test suite. Seeking an entry-level or project-based role building reliable business automations.',
  skills: [
    ['Workflow automation', 'n8n (sub-workflows, webhooks, schedules, error workflows, human-in-the-loop approvals), REST APIs, Gmail, Google Sheets'],
    ['AI', 'OpenAI API, LLM structured outputs (JSON schemas), prompt design, AI agents, prompt-injection safeguards'],
    ['Programming & data', 'JavaScript (n8n Code nodes), Python, SQL, Pandas, Machine Learning fundamentals'],
    ['Practices', 'End-to-end testing with sample data, Git/GitHub, secret scanning before publishing workflows'],
  ],
  projectsIntro: 'Personal projects, built and tested with sample data on a self-hosted n8n 2.x instance. Workflows on GitHub.',
  projects: [
    {
      name: 'AI Lead Management System',
      stack: 'n8n · OpenAI · Gmail · Google Sheets',
      bullets: [
        'Captures leads from a web form and Gmail; validates, deduplicates and filters spam before any AI call.',
        'Scores leads 0–100 with an OpenAI rubric returning strict JSON; replies in the lead’s language and resists prompt injection.',
        'Swappable CRM sub-workflow (Google Sheets live, HubSpot API provider prepared), owner alerts and a 3-step follow-up that stops when the lead replies.',
        'Verified with 25 automated end-to-end checks, including a simulated 12-day follow-up sequence.',
      ],
    },
    {
      name: 'AI E-commerce Support Assistant',
      stack: 'n8n · OpenAI · Gmail · Webhooks · Google Sheets',
      bullets: [
        'Classifies email and chat messages by intent, sentiment and confidence; answers only from verified order data and a knowledge base.',
        'Shares order details only when the sender’s email matches the order; escalates complaints and unanswered questions as prioritized tickets.',
        'Tested against a demo store with 14 automated checks (data-leak, prompt-injection and multilingual cases).',
      ],
    },
    {
      name: 'AI Content Automation',
      stack: 'n8n · OpenAI · Google Sheets · Gmail',
      bullets: [
        'Turns a brief into three angles and drafts for LinkedIn, X, Instagram and a short video script using a brand-voice sheet.',
        'Enforces platform limits, hashtags and banned words in code; posts become “ready to publish” only after approval via an email Approve/Reject step.',
        'Verified with 14 automated checks and a live approval test.',
      ],
    },
    {
      name: 'HVAC Lead Assistant',
      stack: 'n8n Automation Prototype · In progress',
      bullets: [
        'Configured Gmail and Google Sheets integrations in n8n for lead intake; tested with incoming emails and verified that records were added to Google Sheets.',
      ],
    },
  ],
  education: { school: 'Horus University (HUE), Egypt', degree: 'B.Sc. studies in Artificial Intelligence & Data Science', grad: 'Expected graduation: 2028' },
  languages: 'Arabic: Native | English: Intermediate (B1)',
};
