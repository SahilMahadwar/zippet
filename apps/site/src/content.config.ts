import { defineCollection } from 'astro:content';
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

export const collections = { site, seo, faq };
