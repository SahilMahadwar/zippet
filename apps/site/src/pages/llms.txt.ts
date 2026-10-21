import type { APIRoute } from 'astro';
import { getCollection, getEntry } from 'astro:content';
import { routeIdToPath } from '../lib/seo/routes';
import type { FaqDoc, SeoRecord, SiteSettings } from '../lib/seo/types';

/**
 * llms.txt -- the same site map robots.txt gives a crawler, written for a model
 * that will read the answer rather than rank the page.
 *
 * Generated from the SEO records for the same reason robots.txt is generated
 * from settings.yaml: a hand-written file is a second copy of the routes, and
 * the second copy is the one that goes stale.
 *
 * The one thing this must never do is advertise a route that does not exist.
 * Six records under src/content/seo/ describe pages the porter has not built
 * yet, and llms.txt is consumed by clients that will happily fetch every link
 * in it. `import.meta.glob` is the check: it resolves at build *and* under
 * `astro dev` with no extra state to keep in sync, unlike the integration's
 * `pages` list, which only exists after the build.
 */
const pageFiles = import.meta.glob('./**/*.astro');

/** `./blog/index.astro` -> `blog`, `./index.astro` -> `index`. */
function fileToRouteId(file: string): string {
  const stem = file.replace(/^\.\//, '').replace(/\.astro$/, '');
  return stem === 'index' ? 'index' : stem.replace(/\/index$/, '');
}

/** Route paths that have a real page file behind them. */
const builtPaths = new Set(
  Object.keys(pageFiles).map((file) => routeIdToPath(fileToRouteId(file))),
);

export const GET: APIRoute = async ({ site }) => {
  const entry = await getEntry('site', 'settings');
  if (!entry) throw new Error('[seo] src/content/site/settings.yaml is missing.');
  const cfg = entry.data as SiteSettings;
  const base = site ?? new URL(cfg.url);

  const records = (await getCollection('seo'))
    .map((e) => ({ id: e.id, data: e.data as SeoRecord }))
    // Same two conditions the sitemap filters on. A page kept out of the index
    // has no business being recommended to a model either.
    .filter((r) => r.data.robots.index && r.data.sitemap.include)
    .filter((r) => builtPaths.has(routeIdToPath(r.id)))
    // Highest sitemap priority first: it is already this site's statement of
    // what matters, so llms.txt should not invent a second ordering.
    .sort((a, b) => b.data.sitemap.priority - a.data.sitemap.priority);

  const lines: string[] = [`# ${cfg.name}`, '', `> ${collapse(cfg.defaultDescription)}`, ''];

  if (records.length) {
    lines.push('## Pages', '');
    for (const { id, data } of records) {
      const title = data.titleOverride || data.title || cfg.defaultTitle;
      const url = new URL(routeIdToPath(id), base).href;
      const description = collapse(data.description || cfg.defaultDescription);
      lines.push(`- [${title}](${url}): ${description}`);
    }
    lines.push('');
  }

  // The FAQ is the highest-signal prose on the site and it is already
  // structured Q&A -- exactly the shape an answer engine wants, and it is
  // reused rather than restated (it also feeds the FAQPage JSON-LD).
  const faq = await getCollection('faq');
  const home = faq.find((e) => e.id === 'home')?.data as FaqDoc | undefined;
  if (home?.items.length) {
    lines.push('## FAQ', '');
    for (const item of home.items) {
      lines.push(`### ${item.question}`, '', collapse(item.answer), '');
    }
  }

  return new Response(lines.join('\n').trimEnd() + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};

/** YAML block scalars arrive with hard wraps; llms.txt wants one line. */
function collapse(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}
