import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import sitemap from '@astrojs/sitemap';
import keystatic from '@keystatic/astro';
import type { ChangeFreqEnum } from '@astrojs/sitemap';
import tailwindcss from '@tailwindcss/vite';
import icon from 'astro-icon';
import {
  loadRedirects,
  loadSeoIndex,
  loadSite,
  toAstroRedirects,
} from './src/lib/seo/load-config-time';
import { isPageRoute } from './src/lib/seo/routes';
import seoAudit from './src/integrations/seo-audit';

// Read with plain fs+yaml: this file is evaluated before the content layer
// exists, so getCollection() is not available here.
const site = loadSite();
const seo = loadSeoIndex();
const redirects = loadRedirects();

/**
 * Keystatic runs dev-only.
 *
 * Its admin needs React and on-demand rendering, neither of which this site
 * otherwise wants -- the design is inline-styles-only with no framework, and
 * production is a plain static build on Cloudflare. Mounting it conditionally
 * keeps React out of the shipped bundle entirely while still giving a local
 * editing UI at /keystatic under `astro dev`.
 *
 * Storage is `local`, so edits write straight to the YAML files on disk and you
 * commit them like any other change. Build with SKIP_KEYSTATIC=true (see the
 * `build` script in package.json).
 */
const withKeystatic = !process.env.SKIP_KEYSTATIC;

/** Built page URL -> the path key used in the SEO index. */
const pathOf = (url: string) => {
  const p = new URL(url).pathname;
  return p !== '/' && p.endsWith('/') ? p.slice(0, -1) : p;
};

// https://astro.build/config
export default defineConfig({
  // Must stay identical to `url` in src/content/site/settings.yaml -- seo-audit
  // fails the build if they drift. Without it Astro.site is undefined and
  // canonical, og:url and the sitemap all break.
  site: site.url,

  redirects: toAstroRedirects(redirects),

  integrations: [
    icon(),
    sitemap({
      // A route with no record is INCLUDED rather than dropped, and seo-audit
      // warns about it. Silently omitting pages is the failure mode you never
      // notice; an over-inclusive sitemap is one you do.
      filter: (page) => {
        // /robots.txt, /llms.txt and /og/*.png are built routes but not pages.
        // They are excluded outright rather than by the no-record rule below,
        // which deliberately errs the other way.
        if (!isPageRoute(pathOf(page))) return false;
        const r = seo[pathOf(page)];
        if (!r) return true;
        return r.sitemap.include && r.robots.index;
      },
      serialize: (item) => {
        // The integration emits `https://host/privacy/`, but the SEO layer
        // canonicalises to `/privacy` and wrangler's `drop-trailing-slash`
        // 307s the slashed form. Re-derive <loc> from pathOf() so the sitemap
        // lists the URL the canonical actually names, not one that redirects.
        const url = new URL(pathOf(item.url), site.url).href;
        const r = seo[pathOf(item.url)];
        if (!r) return { ...item, url };
        return {
          ...item,
          url,
          priority: r.sitemap.priority,
          // Same strings, but the integration types this as `sitemap`'s enum.
          changefreq: r.sitemap.changefreq as unknown as ChangeFreqEnum,
          ...(r.sitemap.lastmod
            ? { lastmod: new Date(r.sitemap.lastmod).toISOString() }
            : {}),
          ...(r.alternates.length
            ? {
                links: r.alternates.map((a) => ({
                  lang: a.hreflang,
                  url: new URL(a.href, site.url).href,
                })),
              }
            : {}),
        };
      },
    }),
    seoAudit({ site, seo, redirects }),
    ...(withKeystatic ? [react(), keystatic()] : []),
  ],

  vite: {
    plugins: [tailwindcss()],
  },
});
