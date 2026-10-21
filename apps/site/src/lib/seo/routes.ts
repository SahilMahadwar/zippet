/**
 * Route <-> record-id mapping.
 *
 * The record id is the filename stem, and the stem *is* the route segment —
 * `index.yml` -> `/`, `how-it-works.yml` -> `/how-it-works`, `blog/post.yml` ->
 * `/blog/post`. One source of truth, so a record can never drift from the route
 * it describes, and a CMS slug field maps straight onto the URL.
 */

/** Strip the trailing slash from everything except the root. */
export function normalizePath(pathname: string): string {
  if (!pathname.startsWith('/')) pathname = `/${pathname}`;
  if (pathname !== '/' && pathname.endsWith('/')) return pathname.slice(0, -1);
  return pathname;
}

export function pathToRouteId(pathname: string): string {
  const p = normalizePath(pathname);
  return p === '/' ? 'index' : p.slice(1);
}

export function routeIdToPath(id: string): string {
  return id === 'index' ? '/' : `/${id}`;
}

/**
 * Absolute URL for `href` against the site origin. Already-absolute hrefs pass
 * through untouched so a CMS can point og:image at a CDN.
 */
export function absolute(href: string, siteUrl: URL | string): string {
  if (!href) return '';
  if (/^https?:\/\//i.test(href)) return href;
  return new URL(href, siteUrl).href;
}

/**
 * Is this origin a throwaway preview host rather than the real site?
 *
 * `*.workers.dev` and `*.pages.dev` are Cloudflare's free per-project
 * hostnames. A site served there must not be indexed: it would compete with
 * the real domain for the same content and, once the real domain lands, leave
 * a stale duplicate in the index.
 *
 * Deriving this from the hostname rather than an env flag means indexing turns
 * itself back on the moment `url` in settings.yaml points at a real domain --
 * there is no second switch to remember.
 */
export function isPreviewHost(siteUrl: URL | string): boolean {
  const host = typeof siteUrl === 'string' ? new URL(siteUrl).hostname : siteUrl.hostname;
  return host.endsWith('.workers.dev') || host.endsWith('.pages.dev');
}

/**
 * Is this a real HTML page, as opposed to a generated endpoint?
 *
 * `/robots.txt`, `/llms.txt` and `/og/index.png` are built routes like any
 * other, but they are not pages: they must never enter the sitemap, and the
 * audit must not demand an SEO record for them. A dot in the last segment is
 * the whole test -- page routes here are extensionless by construction, since
 * the record id *is* the route segment (see the note at the top of this file).
 */
export function isPageRoute(pathname: string): boolean {
  const p = normalizePath(pathname);
  return !p.slice(p.lastIndexOf('/') + 1).includes('.');
}
