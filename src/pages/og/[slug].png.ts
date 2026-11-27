/**
 * Generates /og/default.png and /og/<project-slug>.png at build time.
 * New projects get a preview image automatically.
 */
import type { APIRoute, GetStaticPaths } from 'astro';
import { site } from '@/config/site';
import { getProjects } from '@/lib/projects';
import { renderOg } from '@/lib/og';

export const getStaticPaths = (async () => {
  const projects = await getProjects();
  return [
    {
      params: { slug: 'default' },
      props: {
        eyebrow: site.role,
        title: site.name,
        subtitle: site.hero.headline,
        chips: ['n8n', 'OpenAI', 'Claude', 'APIs'],
        footer: site.stack,
      },
    },
    ...projects.map((p) => ({
      params: { slug: p.id },
      props: {
        eyebrow: 'Case study',
        title: p.data.title,
        subtitle: p.data.summary,
        chips: p.data.tags,
        footer: `${site.name} · ${site.role}`,
      },
    })),
  ];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = await renderOg(props as Parameters<typeof renderOg>[0]);
  return new Response(new Uint8Array(png), { headers: { 'Content-Type': 'image/png' } });
};
