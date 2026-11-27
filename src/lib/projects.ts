import { getCollection, type CollectionEntry } from 'astro:content';

export type Project = CollectionEntry<'projects'>;

/**
 * All projects that should be visible, sorted by `order`.
 * Drafts show in `npm run dev` and are removed from production builds.
 */
export async function getProjects(): Promise<Project[]> {
  const all = await getCollection('projects', ({ data }) => (import.meta.env.PROD ? !data.draft : true));
  return all.sort((a, b) => a.data.order - b.data.order);
}

/** Previous/next project for case study navigation (wraps around). */
export function neighbors(list: Project[], id: string) {
  const i = list.findIndex((p) => p.id === id);
  if (list.length < 2 || i === -1) return { prev: undefined, next: undefined };
  return {
    prev: list[(i - 1 + list.length) % list.length],
    next: list[(i + 1) % list.length],
  };
}
