/**
 * ============================================================
 *  SITE CONFIG: the ONE place to edit your personal details.
 * ============================================================
 *  Everything on the site (header, hero, about, contact, SEO,
 *  footer) reads from this file. Change a value here and it
 *  updates everywhere.
 */

export const site = {
  name: 'Omar Sheta',
  role: 'AI Automation Engineer',
  stack: 'n8n · LLMs · APIs',

  /** Used in <title>, search results and link previews. Keep it under ~155 characters. */
  description:
    'Omar Sheta builds AI automations with n8n, LLMs and APIs that capture leads, answer customers and ship content, so teams spend less time on repetitive work.',

  hero: {
    eyebrow: 'Available for remote projects',
    headline: 'I build AI automations that give your team hours back every week.',
    subheadline:
      'Lead capture, customer support and content workflows built with n8n, LLMs and the tools you already use. Tested, documented and handed off so your team can run them.',
  },

  email: 'omarsheta784@gmail.com',

  /** Subject line pre-filled when someone clicks "Hire me". */
  hireMeSubject: 'Automation project inquiry',

  /**
   * GitHub. The username is configurable until you confirm it.
   * Repos are expected at github.com/<username>/<repo>.
   */
  github: {
    username: '0marsheta',
    portfolioRepo: 'portfolio',
    workflowsRepo: 'n8n-workflows',
  },

  linkedin: 'https://www.linkedin.com/in/0mar-sheta',

  /**
   * TODO: Paste your Calendly link (e.g. 'https://calendly.com/omar-sheta/30min').
   * While empty, every "Book a call" button is hidden automatically.
   */
  calendly: '',

  /** TODO (optional): Upwork profile URL. Hidden while empty. */
  upwork: '',

  location: 'Egypt',
  availability: 'Remote · flexible scheduling for US and international clients',

  /**
   * Path inside /public. The "Download CV" button only appears once this
   * file exists. TODO: add public/cv/Omar-Sheta-CV.pdf
   */
  cvPath: '/cv/Omar-Sheta-CV.pdf',

  education: {
    degree: 'B.Sc. in Artificial Intelligence & Data Science',
    school: 'Horus University, Egypt',
    graduation: 'Expected 2028',
  },

  /**
   * Short bio for the About section. Keep it honest and concrete.
   * TODO: review and personalize this draft.
   */
  bio: [
    'I’m an AI & Data Science student who specializes in one thing: turning repetitive business processes into reliable automations. I design workflows in n8n, connect them to LLMs like OpenAI and Claude, and wire them into the tools teams already use, such as CRMs, Google Workspace, Airtable and WhatsApp.',
    'I care about the parts that make an automation safe to depend on: clear prompts, input validation, error handling, retries, and documentation your team can actually read. Every project in this portfolio is one I designed, built and tested myself.',
  ],

  /** Grouped skills for the About section. */
  skills: [
    { group: 'Automation', items: ['n8n', 'Webhooks', 'REST APIs', 'Scheduling & queues', 'Error handling'] },
    { group: 'AI', items: ['OpenAI API', 'Claude API', 'AI Agents', 'Prompt design', 'Structured outputs'] },
    { group: 'Data & tools', items: ['Google Sheets', 'Airtable', 'CRM integrations', 'WhatsApp API', 'Gmail'] },
    { group: 'Code', items: ['Python', 'JavaScript (n8n Code node)', 'JSON', 'SQL basics'] },
  ],
} as const;

/** Tools shown in the trust strip. `icon` must be a simple-icons slug, or omitted for a text badge. */
export const tools: { name: string; icon?: string }[] = [
  { name: 'n8n', icon: 'siN8n' },
  { name: 'OpenAI' },
  { name: 'Claude', icon: 'siClaude' },
  { name: 'Google Sheets', icon: 'siGooglesheets' },
  { name: 'Gmail', icon: 'siGmail' },
  { name: 'WhatsApp API', icon: 'siWhatsapp' },
  { name: 'Airtable', icon: 'siAirtable' },
  { name: 'HubSpot', icon: 'siHubspot' },
  { name: 'Telegram', icon: 'siTelegram' },
  { name: 'Python', icon: 'siPython' },
];

/** Main navigation (in-page anchors on the home page). */
export const nav = [
  { label: 'Work', href: '/#work' },
  { label: 'Services', href: '/#services' },
  { label: 'Process', href: '/#process' },
  { label: 'About', href: '/#about' },
  { label: 'Contact', href: '/#contact' },
];
