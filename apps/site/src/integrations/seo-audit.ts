import { writeFile } from 'node:fs/promises';
import type { AstroIntegration } from 'astro';
import { isPageRoute, isPreviewHost, normalizePath } from '../lib/seo/routes';
import type { RedirectRule, SeoRecord, SiteSettings } from '../lib/seo/types';

/**
 * Routes that carry their SEO inline instead of in src/content/seo/.
 *
 * Only the 404, and deliberately: a `404.yaml` would appear in Keystatic's
 * route list as though its metadata were worth editing, and the page is never
 * indexed, linked or shared. It states its own title and noindex in the
 * `seo={{...}}` prop on Layout -- see src/pages/404.astro.
 */
const SELF_DESCRIBING = new Set(['/404']);

/** Google truncates around these; they are guidance, not hard limits. */
const TITLE_MAX = 60;
const DESCRIPTION_MAX = 155;

interface Options {
  site: SiteSettings;
  seo: Record<string, SeoRecord>;
  redirects: RedirectRule[];
}

/**
 * Build-time SEO checks plus the Cloudflare `_redirects` emitter.
 *
 * Everything here is a warning rather than a build failure, with one exception:
 * a mismatch between `site:` in astro.config.ts and `url` in settings.yaml is
 * fatal, because every canonical and og:url on the site would be wrong and the
 * damage is not visible by looking at the page.
 */
export default function seoAudit(options: Options): AstroIntegration {
  const { site, seo, redirects } = options;

  return {
    name: 'seo-audit',
    hooks: {
      'astro:config:done': ({ config, logger }) => {
        const configured = config.site?.replace(/\/$/, '');
        const declared = site.url.replace(/\/$/, '');
        if (configured !== declared) {
          throw new Error(
            `[seo-audit] astro.config \`site\` (${configured}) does not match ` +
              `settings.yaml \`url\` (${declared}). Every canonical and og:url ` +
              `would be wrong. Make them identical.`,
          );
        }
        // loadSite() is a raw cast with no zod defaulting, so a settings file
        // that predates the analytics group would have `undefined` here.
        const umami = site.analytics?.umami;
        if (umami?.enabled && !umami.websiteId) {
          logger.warn(
            'analytics.umami.enabled is true but websiteId is empty — the ' +
              'tracker will not be emitted.',
          );
        }
        if (umami?.enabled && umami.websiteId && !umami.domains?.length && declared.includes('example.com')) {
          logger.warn(
            'analytics data-domains derives from the placeholder origin, so it ' +
              'will render as example.com — the tracker would load and then ' +
              'silently never report. Set the real origin, or list the hosts ' +
              'explicitly in analytics.umami.domains.',
          );
        }

        if (declared.includes('example.com')) {
          logger.warn(
            'site url is still the placeholder — canonical, og:url and the ' +
              'sitemap all point at example.com. Set the real origin in ' +
              'src/content/site/settings.yaml and astro.config.ts.',
          );
        }

        // --- fields nothing can derive ---------------------------------
        // Each of these degrades a share or a search result silently: the page
        // renders fine and looks fine locally, and the damage is only visible
        // in someone else's timeline or someone else's Search Console.
        if (!site.defaultOgImage?.src) {
          logger.warn(
            'defaultOgImage.src is empty — a page with no SEO record of its ' +
              'own (the 404) will share as a bare text link. Record-backed ' +
              'routes use their generated /og/<route>.png and are unaffected.',
          );
        }
        if (site.twitter?.defaultCard === 'summary_large_image' && !site.twitter.site) {
          logger.warn(
            'twitter.site is empty — the card renders without attribution. ' +
              'Set the @handle in settings.yaml.',
          );
        }
        if (!site.organization?.logo) {
          logger.warn(
            'organization.logo is empty — the Organization JSON-LD node ships ' +
              'without an image, which is what a knowledge panel reads.',
          );
        }
        if (!site.organization?.sameAs?.length) {
          logger.warn(
            'organization.sameAs is empty — nothing ties this site to its ' +
              'social or Crunchbase profiles, so search engines cannot ' +
              'consolidate them into one entity.',
          );
        }
        const verified = Object.values(site.verification ?? {}).some(Boolean);
        if (!verified && !isPreviewHost(site.url)) {
          logger.warn(
            'no verification token is set — the site is live but cannot be ' +
              'claimed in Search Console or Bing Webmaster Tools.',
          );
        }
      },

      'astro:build:done': async ({ dir, pages, logger }) => {
        // --- built routes vs records -------------------------------------
        // isPageRoute drops the generated endpoints -- /robots.txt, /llms.txt
        // and every /og/*.png -- which have no SEO record and are not supposed
        // to. The same predicate keeps them out of the sitemap.
        const built = new Set(
          pages
            .map((p) => normalizePath(`/${p.pathname}`))
            .filter((p) => isPageRoute(p)),
        );

        for (const path of built) {
          if (SELF_DESCRIBING.has(path)) continue;
          if (!seo[path]) {
            logger.warn(`no SEO record for built route ${path} — add src/content/seo/${path === '/' ? 'index' : path.slice(1)}.yaml`);
          }
        }
        const pending = Object.keys(seo).filter((p) => !built.has(p));
        if (pending.length) {
          logger.info(`pending routes (record written, page not built yet): ${pending.join(', ')}`);
        }

        // --- duplicate + overlong metadata -------------------------------
        const byTitle = new Map<string, string[]>();
        const byDescription = new Map<string, string[]>();

        for (const [path, r] of Object.entries(seo)) {
          if (!built.has(path)) continue; // pending routes cannot collide yet
          const title = r.titleOverride || (r.title && site.titleTemplate.replace('%s', r.title)) || site.defaultTitle;
          const description = r.description || site.defaultDescription;

          byTitle.set(title, [...(byTitle.get(title) ?? []), path]);
          byDescription.set(description, [...(byDescription.get(description) ?? []), path]);

          if (title.length > TITLE_MAX) {
            logger.warn(`${path}: title is ${title.length} chars (>${TITLE_MAX}); Google will truncate it`);
          }
          if (description.length > DESCRIPTION_MAX) {
            logger.warn(`${path}: description is ${description.length} chars (>${DESCRIPTION_MAX})`);
          }
          if (!r.description) {
            logger.warn(`${path}: no description of its own — falling back to the site default`);
          }
        }
        for (const [title, paths] of byTitle) {
          if (paths.length > 1) logger.warn(`duplicate title across ${paths.join(', ')}: "${title}"`);
        }
        for (const [description, paths] of byDescription) {
          if (paths.length > 1) logger.warn(`duplicate description across ${paths.join(', ')}`);
        }

        // --- canonicals that point nowhere --------------------------------
        // A canonical is the one tag whose damage is entirely invisible from
        // the page carrying it: the page renders, and the crawler quietly
        // credits a URL that 404s. Only same-origin canonicals are checkable --
        // an off-site one is a deliberate cross-domain claim.
        for (const [path, r] of Object.entries(seo)) {
          if (!built.has(path) || !r.canonical) continue;
          const target = new URL(r.canonical, site.url);
          if (target.origin !== new URL(site.url).origin) continue;
          if (!built.has(normalizePath(target.pathname))) {
            logger.warn(
              `${path}: canonical points at ${target.pathname}, which is not a built route`,
            );
          }
        }

        // --- indexable but absent from the sitemap ------------------------
        for (const [path, r] of Object.entries(seo)) {
          if (!built.has(path)) continue;
          if (r.robots.index && !r.sitemap.include) {
            logger.warn(`${path}: indexable but excluded from the sitemap — usually a mistake`);
          }
        }

        // --- _headers: X-Robots-Tag on preview hosts ----------------------
        // The noindex meta tag only reaches HTML. sitemap.xml, robots.txt and
        // any other asset need the header, or a *.workers.dev deploy is only
        // partly shielded from the index.
        if (isPreviewHost(site.url)) {
          await writeFile(
            new URL('_headers', dir),
            '/*\n  X-Robots-Tag: noindex, nofollow\n',
            'utf8',
          );
          logger.warn(
            `${site.url} is a preview host — every page is forced to noindex and ` +
              '_headers sets X-Robots-Tag. Point `url` in settings.yaml at the ' +
              'real domain to turn indexing back on.',
          );
        }

        // --- _redirects for Cloudflare Workers static assets --------------
        // Cloudflare uses `:param`; Astro's data file uses `[param]`.
        const cf = (s: string) => s.replace(/\[(\.\.\.)?(\w+)\]/g, (_m, spread, name) => (spread ? `:${name}*` : `:${name}`));
        const body = redirects.map((r) => `${cf(r.from)} ${cf(r.to)} ${r.status}`).join('\n');
        await writeFile(new URL('_redirects', dir), body ? body + '\n' : '', 'utf8');
        logger.info(`wrote _redirects (${redirects.length} rule${redirects.length === 1 ? '' : 's'})`);
      },
    },
  };
}
