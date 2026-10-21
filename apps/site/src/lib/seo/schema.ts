/**
 * Zod schemas for the SEO content layer — the runtime source of truth.
 *
 * Every field carries a default, so a CMS-authored file only has to state what
 * differs. The shapes these produce are mirrored as plain types in `./types.ts`
 * for the config-time code, which cannot import `astro:content`.
 */
import { z } from 'astro:content';
// `z` from astro:content is a value, not a namespace, so the generic bound below
// needs the type imported from zod itself.
import type { ZodType } from 'zod';

export const robotsSchema = z
  .object({
    index: z.boolean().default(true),
    follow: z.boolean().default(true),
    noarchive: z.boolean().default(false),
    nosnippet: z.boolean().default(false),
    noimageindex: z.boolean().default(false),
    notranslate: z.boolean().default(false),
    // Keystatic's integer field writes null when left blank, and zod's
    // .default() only fires on undefined -- so null has to be absorbed
    // explicitly or a CMS save would fail the next build.
    maxSnippet: z.number().int().nullish().transform((v) => v ?? -1),
    maxImagePreview: z.enum(['none', 'standard', 'large']).default('large'),
    maxVideoPreview: z.number().int().nullish().transform((v) => v ?? -1),
    /** RFC-850 date. Empty string omits the directive. */
    unavailableAfter: z.string().default(''),
  })
  .prefault({});

/**
 * Structured-data blocks.
 *
 * On disk these use Keystatic's `fields.blocks` shape -- `{ discriminant, value }`
 * -- because the CMS is what writes the file and its native format is the
 * contract. The transform flattens each one to `{ type, ...fields }`, which is
 * what src/lib/seo/jsonld.ts consumes, so the verbosity stops at this boundary.
 *
 * A discriminated union rather than a free-form JSON field: picking `Article`
 * gets you a form that *requires* datePublished, and a typo in a schema.org key
 * fails the build instead of silently emitting invalid markup. `Raw` is the
 * escape hatch so the schema is never what blocks a launch.
 */
const block = <D extends string, V extends ZodType>(discriminant: D, value: V) =>
  z.object({ discriminant: z.literal(discriminant), value });

export const structuredDataSchema = z
  .discriminatedUnion('discriminant', [
    // `fields.empty()` writes a null value.
    block('WebPage', z.null().optional()),
    block('FAQPage', z.object({ source: z.string() })),
    block(
      'BreadcrumbList',
      z.object({
        items: z.array(z.object({ name: z.string(), href: z.string() })),
      }),
    ),
    block(
      'Article',
      z.object({
        headline: z.string().default(''),
        datePublished: z.string(),
        dateModified: z.string().default(''),
        authorName: z.string(),
        image: z.string().default(''),
        section: z.string().default(''),
        tags: z.array(z.string()).default([]),
      }),
    ),
    block(
      'Product',
      z.object({
        name: z.string(),
        sku: z.string().default(''),
        brand: z.string().default(''),
        price: z.string(),
        currency: z.string().default('USD'),
        availability: z.enum(['InStock', 'OutOfStock', 'PreOrder']).default('InStock'),
      }),
    ),
    block(
      'SoftwareApplication',
      z.object({
        name: z.string(),
        applicationCategory: z.string(),
        operatingSystem: z.string(),
        offersPrice: z.string().default('0'),
        offersCurrency: z.string().default('USD'),
      }),
    ),
    block('Raw', z.object({ json: z.record(z.string(), z.unknown()) })),
  ])
  .transform((b) => ({ type: b.discriminant, ...(b.value ?? {}) }));

export const seoSchema = z.object({
  /** Run through `site.titleTemplate`. Use for ordinary pages. */
  title: z.string().default(''),
  /** Used verbatim, never templated. Wins over `title`. */
  titleOverride: z.string().default(''),
  description: z.string().default(''),
  /** Empty derives from `site.url` + pathname. */
  canonical: z.string().default(''),
  /** Escape hatch when the filename stem is not the route segment. */
  routeOverride: z.string().default(''),
  robots: robotsSchema,
  og: z
    .object({
      type: z.enum(['website', 'article', 'product', 'profile']).default('website'),
      title: z.string().default(''),
      description: z.string().default(''),
      image: z.string().default(''),
      imageAlt: z.string().default(''),
    })
    .prefault({}),
  twitter: z
    .object({
      card: z.enum(['', 'summary', 'summary_large_image', 'app', 'player']).default(''),
      image: z.string().default(''),
      creator: z.string().default(''),
    })
    .prefault({}),
  alternates: z
    .array(z.object({ hreflang: z.string(), href: z.string() }))
    .default([]),
  sitemap: z
    .object({
      include: z.boolean().default(true),
      priority: z.number().min(0).max(1).default(0.5),
      changefreq: z
        .enum(['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'])
        .default('weekly'),
      lastmod: z.string().default(''),
    })
    .prefault({}),
  structuredData: z.array(structuredDataSchema).default([]),
});

export const siteSchema = z.object({
  name: z.string(),
  legalName: z.string().default(''),
  /** Must match `site:` in astro.config.ts. The audit integration checks this. */
  url: z.url(),
  locale: z.string().default('en-US'),
  localeOg: z.string().default('en_US'),
  /** `%s` is the per-route `title`. Never applied to `titleOverride`. */
  titleTemplate: z.string().default('%s'),
  defaultTitle: z.string(),
  defaultDescription: z.string(),
  defaultOgImage: z
    .object({
      src: z.string().default(''),
      width: z.number().nullable().default(null),
      height: z.number().nullable().default(null),
      alt: z.string().default(''),
      type: z.string().default(''),
    })
    .prefault({}),
  twitter: z
    .object({
      site: z.string().default(''),
      creator: z.string().default(''),
      defaultCard: z
        .enum(['summary', 'summary_large_image', 'app', 'player'])
        .default('summary_large_image'),
    })
    .prefault({}),
  organization: z
    .object({
      logo: z.string().default(''),
      logoWidth: z.number().nullable().default(null),
      logoHeight: z.number().nullable().default(null),
      email: z.string().default(''),
      foundingDate: z.string().default(''),
      sameAs: z.array(z.string()).default([]),
    })
    .prefault({}),
  website: z
    .object({
      /** e.g. `/search?q={search_term_string}`. Empty disables SearchAction. */
      searchAction: z.string().default(''),
    })
    .prefault({}),
  analytics: z
    .object({
      umami: z
        .object({
          enabled: z.boolean().default(false),
          /** Empty disables the tracker regardless of `enabled`. */
          websiteId: z.string().default(''),
          scriptUrl: z.string().default('https://cloud.umami.is/script.js'),
          /** Empty derives the hostname from `url`. */
          domains: z.array(z.string()).default([]),
          /** Pathnames that never report, e.g. an internal reference page. */
          excludeRoutes: z.array(z.string()).default([]),
          tag: z.string().default(''),
          respectDoNotTrack: z.boolean().default(false),
          excludeSearch: z.boolean().default(false),
        })
        .prefault({}),
    })
    .prefault({}),
  verification: z
    .object({
      google: z.string().default(''),
      bing: z.string().default(''),
      pinterest: z.string().default(''),
      yandex: z.string().default(''),
    })
    .prefault({}),
  robots: z
    .object({
      groups: z
        .array(
          z.object({
            userAgent: z.array(z.string()).default(['*']),
            allow: z.array(z.string()).default([]),
            disallow: z.array(z.string()).default([]),
            crawlDelay: z.number().nullable().default(null),
          }),
        )
        .default([]),
      extraSitemaps: z.array(z.string()).default([]),
      host: z.string().default(''),
    })
    .prefault({}),
});

export const faqSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string(),
        question: z.string(),
        answer: z.string(),
      }),
    )
    .default([]),
});
