import { site } from '@/config/site';

export const mailto = (subject: string = site.hireMeSubject) =>
  `mailto:${site.email}?subject=${encodeURIComponent(subject)}`;

export const githubProfile = `https://github.com/${site.github.username}`;
export const workflowsRepo = `${githubProfile}/${site.github.workflowsRepo}`;
export const workflowFolder = (slug: string) => `${workflowsRepo}/tree/main/${slug}`;
