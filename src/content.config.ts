/**
 * Content schema for case studies.
 * ---------------------------------
 * To add a project: create ONE file in src/content/projects/<slug>.md
 * (copy an existing one). The file name becomes the URL: /projects/<slug>.
 *
 * Images, videos and downloads are picked up automatically by file name.
 * See README → "Add a new project".
 */
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

/** One node in the workflow diagram. `kind` controls the icon and color. */
const flowNode = z.object({
  label: z.string(),
  /** The n8n node(s) behind this step, shown in mono font, e.g. "Webhook", "AI Agent". */
  node: z.string().optional(),
  kind: z.enum(['trigger', 'ai', 'logic', 'action', 'output', 'human']),
});

/** A titled step or explanation block. Supports `inline code` and **bold**. */
const block = z.object({
  title: z.string(),
  detail: z.string(),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    /** One line, shown on cards. Describe the business problem. */
    summary: z.string(),
    /** One line, shown on cards. The business value, with no invented numbers. */
    impact: z.string(),
    /**
     * Optional headline metric. Only add a REAL number you measured.
     * Hidden on the site while missing.
     */
    metric: z.object({ value: z.string(), label: z.string() }).optional(),
    /** Display order on the home page (1 = first). */
    order: z.number().int(),
    /**
     * true = unfinished. Visible in `npm run dev` (with a DRAFT badge),
     * completely excluded from the production build.
     */
    draft: z.boolean().default(false),
    tags: z.array(z.string()).min(1),
    tools: z.array(z.string()).min(1),

    /** Case study sections */
    problem: z.string(),
    solution: z.array(block).min(1),
    flow: z.array(flowNode).min(2),
    logic: z.array(block).min(1),
    results: z.array(z.string()).min(1),

    /**
     * Optional demo video. The section is hidden while this is missing.
     *  - youtube: the video ID (the part after v=). Use an UNLISTED video.
     *  - loom:    the share ID (the part after loom.com/share/)
     *  - mp4:     a file name inside public/videos/, e.g. "ai-lead-management.mp4"
     */
    video: z
      .object({
        provider: z.enum(['youtube', 'loom', 'mp4']),
        id: z.string(),
        title: z.string().optional(),
      })
      .optional(),

    /** Set true once this project's folder is pushed to your n8n-workflows repo, to show "View on GitHub". */
    githubPublished: z.boolean().default(false),
    /** Optional override for the GitHub link (defaults to <workflowsRepo>/tree/main/<slug>). */
    githubUrl: z.url().optional(),
  }),
});

export const collections = { projects };
