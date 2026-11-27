import { site } from '@/config/site';

export const githubProfile = `https://github.com/${site.github.username}`;
export const workflowsRepo = `${githubProfile}/${site.github.workflowsRepo}`;
export const workflowFolder = (slug: string) => `${workflowsRepo}/tree/main/${slug}`;
