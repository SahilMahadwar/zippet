/**
 * Reads the SEO data with plain fs + yaml, for code that runs BEFORE the
 * content layer exists.
 *
 * `astro.config.ts` is evaluated before Astro boots the content collections, so
 * `getCollection()` is unavailable there -- but the sitemap's `filter` and
 * `serialize` hooks need the per-route records. Hence this parallel reader.
 *
 * Everything here applies the same defaults as ../seo/schema.ts. The zod
 * schemas remain the source of truth for page-time reads; if a field is added
 * there, mirror it here.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { normalizePath, routeIdToPath } from './routes';
import type { RedirectRule, SeoRecord, SiteSettings } from './types';

const CONTENT = 'src/content';

function readYaml(path: string): any {
  return parse(readFileSync(path, 'utf8')) ?? {};
}

export function loadSite(): SiteSettings {
  return readYaml(join(CONTENT, 'site/settings.yaml')) as SiteSettings;
}

/** Defaults matching seoSchema, applied to a partially-specified record. */
function withDefaults(raw: any): SeoRecord {
  return {
    title: raw.title ?? '',
    titleOverride: raw.titleOverride ?? '',
    description: raw.description ?? '',
    canonical: raw.canonical ?? '',
    routeOverride: raw.routeOverride ?? '',
    robots: {
      index: raw.robots?.index ?? true,
      follow: raw.robots?.follow ?? true,
      noarchive: raw.robots?.noarchive ?? false,
      nosnippet: raw.robots?.nosnippet ?? false,
      noimageindex: raw.robots?.noimageindex ?? false,
      notranslate: raw.robots?.notranslate ?? false,
      maxSnippet: raw.robots?.maxSnippet ?? -1,
      maxImagePreview: raw.robots?.maxImagePreview ?? 'large',
      maxVideoPreview: raw.robots?.maxVideoPreview ?? -1,
      unavailableAfter: raw.robots?.unavailableAfter ?? '',
    },
    og: {
      type: raw.og?.type ?? 'website',
      title: raw.og?.title ?? '',
      description: raw.og?.description ?? '',
      image: raw.og?.image ?? '',
      imageAlt: raw.og?.imageAlt ?? '',
    },
    twitter: {
      card: raw.twitter?.card ?? '',
      image: raw.twitter?.image ?? '',
      creator: raw.twitter?.creator ?? '',
    },
    alternates: raw.alternates ?? [],
    sitemap: {
      include: raw.sitemap?.include ?? true,
      priority: raw.sitemap?.priority ?? 0.5,
      changefreq: raw.sitemap?.changefreq ?? 'weekly',
      lastmod: raw.sitemap?.lastmod ? String(raw.sitemap.lastmod) : '',
    },
    // Mirror the flattening schema.ts does: Keystatic writes
    // {discriminant, value}; everything downstream wants {type, ...fields}.
    structuredData: (raw.structuredData ?? []).map((b: any) =>
      b && 'discriminant' in b ? { type: b.discriminant, ...(b.value ?? {}) } : b,
    ),
  };
}

/** All SEO records keyed by normalized route path: `/`, `/features`, ... */
export function loadSeoIndex(): Record<string, SeoRecord> {
  const dir = join(CONTENT, 'seo');
  const out: Record<string, SeoRecord> = {};
  if (!existsSync(dir)) return out;

  // Recursive, like the content collection's `**/*.{yml,yaml}` glob: a record
  // at seo/guides/<slug>.yaml is the route /guides/<slug>. Without this the OG
  // endpoint, sitemap data and audit never see nested records.
  for (const file of readdirSync(dir, { recursive: true }) as string[]) {
    if (!file.endsWith('.yml') && !file.endsWith('.yaml')) continue;
    const id = file.split(/[\\/]/).join('/').replace(/\.ya?ml$/, '');
    const record = withDefaults(readYaml(join(dir, file)));
    const path = normalizePath(record.routeOverride || routeIdToPath(id));
    out[path] = record;
  }
  return out;
}

export function loadRedirects(): RedirectRule[] {
  const path = 'src/data/redirects.yaml';
  if (!existsSync(path)) return [];
  // Keystatic models the document as a single `rules` field, so the file is an
  // object rather than a bare array. Status arrives as a string from its select.
  const raw = readYaml(path);
  const rules: any[] = Array.isArray(raw) ? raw : (raw.rules ?? []);
  return rules.map((r) => ({ ...r, status: Number(r.status) as RedirectRule['status'] }));
}

/**
 * Shape Astro's `redirects:` config option expects.
 *
 * Parameterised rules are deliberately dropped. Astro validates that a dynamic
 * redirect's destination matches an existing route in the project and fails the
 * build otherwise -- so a rule pointing at a route you have not written yet
 * would break `astro build`. `dist/_redirects` carries no such requirement and
 * emits every rule, so on Cloudflare nothing is lost; on a host with no
 * redirect file, dynamic rules simply do not get an HTML stub.
 */
export function toAstroRedirects(
  rules: RedirectRule[],
): Record<string, { status: RedirectRule['status']; destination: string }> {
  return Object.fromEntries(
    rules
      .filter((r) => !r.from.includes('[') && !r.to.includes('['))
      .map((r) => [r.from, { status: r.status, destination: r.to }]),
  );
}
