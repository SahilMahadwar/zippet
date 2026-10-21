/**
 * Social card images, one per indexable SEO record, rendered at build time.
 *
 * The cards are generated rather than designed so they cannot drift: the title
 * and description come from the same `src/content/seo/<route>.yaml` records
 * that own the `<title>` and `<meta name=description>`, resolved with the same
 * precedence. Editing a record in Keystatic re-renders its card.
 *
 * Route ids map straight onto slugs -- `index` -> `/og/index.png`,
 * `how-it-works` -> `/og/how-it-works.png` -- which is what lets resolve.ts
 * derive a page's og:image from its route with no per-record wiring. See
 * `isPageRoute()` in src/lib/seo/routes.ts for how these stay out of the
 * sitemap and the audit's record check.
 *
 * Reads the YAML with loadSeoIndex()/loadSite() rather than `astro:content`:
 * OGImageRoute needs its `pages` map up front, at module scope, and the
 * config-time loaders are already synchronous fs reads of the same files.
 */
import { OGImageRoute } from 'astro-og-canvas';
import { loadSeoIndex, loadSite } from '../../lib/seo/load-config-time';
import { pathToRouteId } from '../../lib/seo/routes';

const site = loadSite();
const seo = loadSeoIndex();

/** Design tokens, mirrored from src/styles/global.css. */
const INK: [number, number, number] = [0x11, 0x10, 0x13];
const INK_SOFT: [number, number, number] = [0x2b, 0x29, 0x30];
const ACCENT: [number, number, number] = [0x0e, 0x9f, 0x6e];
const WHITE: [number, number, number] = [0xff, 0xff, 0xff];
const MUTED: [number, number, number] = [0xb5, 0xb0, 0xb6];

const FONTS = ['./src/fonts/Archivo-Bold.ttf', './src/fonts/Archivo-Regular.ttf'];

/**
 * Same precedence as resolve.ts: an explicit `titleOverride` wins outright, a
 * `title` goes through the site template, and a record with neither falls back
 * to the site default.
 */
function titleFor(record: (typeof seo)[string]): string {
  if (record.titleOverride) return record.titleOverride;
  if (record.title) return site.titleTemplate.replace('%s', record.title);
  return site.defaultTitle;
}

// Noindex routes get no card: nothing should be sharing them in the first
// place, and generating one is just build time spent on an image no crawler
// will ever ask for.
const pages = Object.fromEntries(
  Object.entries(seo)
    .filter(([, r]) => r.robots.index)
    .map(([path, r]) => [pathToRouteId(path), r]),
);

export const { getStaticPaths, GET } = await OGImageRoute({
  pages,
  getSlug: (routeId) => `${routeId}.png`,
  getImageOptions: (_routeId, record) => ({
    title: titleFor(record),
    description: record.description || site.defaultDescription,
    logo: { path: './src/assets/og-logo.png', size: [232] },
    bgGradient: [INK, INK_SOFT],
    border: { color: ACCENT, width: 16, side: 'block-end' },
    padding: 80,
    font: {
      title: { color: WHITE, size: 64, lineHeight: 1.15, weight: 'Bold', families: ['Archivo'] },
      description: { color: MUTED, size: 30, lineHeight: 1.4, families: ['Archivo'] },
    },
    fonts: FONTS,
  }),
});
