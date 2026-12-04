import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';
import { faqSchema, seoSchema, siteSchema } from './lib/seo/schema';

/**
 * `glob` rather than `file` for the site singleton: the `file` loader turns an
 * object-shaped YAML document into one entry *per top-level key*, which is not
 * what a singleton means. A one-file glob yields a single entry keyed
 * `settings`, and maps cleanly onto a Keystatic `singleton` later.
 */
const site = defineCollection({
  loader: glob({ pattern: 'settings.{yml,yaml}', base: './src/content/site' }),
  schema: siteSchema,
});

/** One file per route; the filename stem is the route segment. */
const seo = defineCollection({
  loader: glob({ pattern: '**/*.{yml,yaml}', base: './src/content/seo' }),
  schema: seoSchema,
});

/** Feeds FAQPage JSON-LD only. The rendered accordion is not driven from this. */
const faq = defineCollection({
  loader: glob({ pattern: '**/*.{yml,yaml}', base: './src/content/faq' }),
  schema: faqSchema,
});

/**
 * Help guides, one Markdown file per guide; the filename stem is the slug under
 * /guides/. This collection owns the page BODY only. Each guide's head (title,
 * description, Article/Breadcrumb JSON-LD, sitemap) lives in its SEO record at
 * src/content/seo/guides/<slug>.yaml, same split as every other page.
 * See src/content/guides/README.md for how to add one.
 */
const guides = defineCollection({
  loader: glob({ pattern: ['*.md', '!README.md'], base: './src/content/guides' }),
  schema: z.object({
    /** The page's H1. Usually the search question, phrased as people type it. */
    title: z.string(),
    /** Small caps label above the H1, e.g. "CHROME" or "X". */
    platform: z.string(),
    /**
     * The 2-3 sentence answer shown first, in the "Short answer" panel. Write it
     * so it stands alone: it is what AI Overviews and featured snippets quote.
     */
    answer: z.string(),
    /** Shown as "Updated <date>". Bump it when the steps change. */
    updated: z.coerce.date(),
    /**
     * What the platform's own help page leaves out: caps, missing search, no
     * export, privacy facts. Rendered as "The limits" after the steps.
     */
    limits: z.array(z.string()).default([]),
    /** The closing pitch. Defaults to the general one in Guide.astro. */
    cta: z
      .object({ heading: z.string(), body: z.string() })
      .optional(),
    /** Drafts render in `astro dev` only and never reach a production build. */
    draft: z.boolean().default(false),
  }),
});

export const collections = { site, seo, faq, guides };
