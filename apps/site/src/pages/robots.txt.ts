import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import type { SiteSettings } from '../lib/seo/types';

/**
 * robots.txt, rendered from src/content/site/settings.yaml.
 *
 * Note what this deliberately does NOT do: it never auto-disallows routes whose
 * SEO record says noindex. Disallowing a URL stops the crawler from fetching
 * it, so it never sees the noindex and the page can linger in the index as a
 * bare URL. Disallow is for things that must not be *fetched*; noindex is for
 * things that must not be *listed*.
 */
export const GET: APIRoute = async ({ site }) => {
  const entry = await getEntry('site', 'settings');
  if (!entry) throw new Error('[seo] src/content/site/settings.yaml is missing.');
  const cfg = entry.data as SiteSettings;
  const base = site ?? new URL(cfg.url);

  const lines: string[] = [];
  for (const g of cfg.robots.groups) {
    for (const ua of g.userAgent) lines.push(`User-agent: ${ua}`);
    for (const a of g.allow) lines.push(`Allow: ${a}`);
    for (const d of g.disallow) lines.push(`Disallow: ${d}`);
    if (g.crawlDelay != null) lines.push(`Crawl-delay: ${g.crawlDelay}`);
    lines.push('');
  }
  if (cfg.robots.host) lines.push(`Host: ${cfg.robots.host}`, '');

  lines.push(`Sitemap: ${new URL('/sitemap-index.xml', base).href}`);
  for (const s of cfg.robots.extraSitemaps) lines.push(`Sitemap: ${s}`);

  return new Response(lines.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
