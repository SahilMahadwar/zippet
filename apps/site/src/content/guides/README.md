# Guides

Help guides at `/guides/<slug>`. Each guide is two files with one slug:

| File | Owns |
|---|---|
| `src/content/guides/<slug>.md` | The page body: short answer, steps, limits, CTA |
| `src/content/seo/guides/<slug>.yaml` | The head: title tag, description, JSON-LD, sitemap |

Same split as the rest of the site: content owns the body, the SEO layer owns
the head. Without the record, `seo-audit` warns and the page falls back to
site-wide defaults.

## Adding one

1. Copy `export-chrome-bookmarks.md` and its record, rename both to the new slug.
2. Frontmatter (schema in `src/content.config.ts`):
   - `title`: the H1, phrased the way people search.
   - `platform`: the eyebrow label, e.g. `X`, `REDDIT`.
   - `answer`: 2-3 sentences that answer the question on their own. This is
     what AI Overviews and featured snippets quote, so put the answer first.
   - `limits`: what the platform's own help page doesn't say (caps, no search,
     no export, privacy facts). This is where Zippet's pitch comes from.
   - `cta`: optional; defaults to the general pitch in `Guide.astro`.
   - `draft: true` while writing. Drafts render in `astro dev` and are left out
     of production builds.
3. Body: `##` sections become the "On this page" nav. Steps for desktop and
   mobile as numbered lists. Screenshots go in a folder next to the file
   (`<slug>/step-1.png`) and are linked relatively, so Astro optimizes them.
4. Record: `title` is the `<title>` (keep it under ~60 chars with the
   " · Zippet" suffix), `description` under 155. Keep the `Article` and
   `BreadcrumbList` blocks; bump `dateModified` and `sitemap.lastmod` on edits.
5. When the first guide goes live, flip `robots.index` and `sitemap.include`
   to `true` in `src/content/seo/guides.yaml`.

The waitlist button carries `data-umami-event="guide-cta"` with the slug, so
Umami counts clicks per guide.
