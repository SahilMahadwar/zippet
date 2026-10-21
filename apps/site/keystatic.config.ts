import { config, collection, singleton, fields } from '@keystatic/core';

/**
 * Keystatic admin for the SEO layer.
 *
 * Local storage on purpose: the admin runs under `astro dev` and writes
 * straight to the files on disk, so the production build stays a plain static
 * site with no React and no adapter. astro.config.ts only mounts the
 * integration when SKIP_KEYSTATIC is unset -- see the note there.
 *
 * Nothing outside this file depends on Keystatic. The YAML layout is the
 * contract, so Sveltia or Decap could be pointed at the same tree instead.
 */

const robots = fields.object(
  {
    index: fields.checkbox({ label: 'Indexable', defaultValue: true }),
    follow: fields.checkbox({ label: 'Follow links', defaultValue: true }),
    noarchive: fields.checkbox({ label: 'No archive', defaultValue: false }),
    nosnippet: fields.checkbox({ label: 'No snippet', defaultValue: false }),
    noimageindex: fields.checkbox({ label: 'No image index', defaultValue: false }),
    notranslate: fields.checkbox({ label: 'No translate', defaultValue: false }),
    maxSnippet: fields.integer({ label: 'Max snippet', defaultValue: -1 }),
    maxImagePreview: fields.select({
      label: 'Max image preview',
      options: [
        { label: 'none', value: 'none' },
        { label: 'standard', value: 'standard' },
        { label: 'large', value: 'large' },
      ],
      defaultValue: 'large',
    }),
    maxVideoPreview: fields.integer({ label: 'Max video preview', defaultValue: -1 }),
    unavailableAfter: fields.text({
      label: 'Unavailable after',
      description: 'RFC-850 date. Leave empty to omit.',
      defaultValue: '',
    }),
  },
  { label: 'Robots', description: 'Crawler directives for this route.' },
);

/**
 * Mirrors the zod discriminated union in src/lib/seo/schema.ts. Adding a block
 * type means editing both -- schema.ts validates, this drives the form.
 */
const structuredData = fields.blocks(
  {
    WebPage: { label: 'WebPage', schema: fields.empty() },
    FAQPage: {
      label: 'FAQPage',
      schema: fields.object({
        source: fields.text({
          label: 'FAQ source',
          description: 'Filename stem in src/content/faq/, e.g. "home".',
        }),
      }),
    },
    BreadcrumbList: {
      label: 'BreadcrumbList',
      schema: fields.object({
        items: fields.array(
          fields.object({
            name: fields.text({ label: 'Name' }),
            href: fields.text({ label: 'Href' }),
          }),
          { label: 'Crumbs', itemLabel: (p) => p.fields.name.value },
        ),
      }),
    },
    Article: {
      label: 'Article',
      schema: fields.object({
        headline: fields.text({ label: 'Headline', defaultValue: '' }),
        datePublished: fields.text({ label: 'Published (YYYY-MM-DD)' }),
        dateModified: fields.text({ label: 'Modified', defaultValue: '' }),
        authorName: fields.text({ label: 'Author' }),
        image: fields.text({ label: 'Image', defaultValue: '' }),
        section: fields.text({ label: 'Section', defaultValue: '' }),
        tags: fields.array(fields.text({ label: 'Tag' }), { label: 'Tags' }),
      }),
    },
    Product: {
      label: 'Product',
      schema: fields.object({
        name: fields.text({ label: 'Name' }),
        sku: fields.text({ label: 'SKU', defaultValue: '' }),
        brand: fields.text({ label: 'Brand', defaultValue: '' }),
        price: fields.text({ label: 'Price' }),
        currency: fields.text({ label: 'Currency', defaultValue: 'USD' }),
        availability: fields.select({
          label: 'Availability',
          options: [
            { label: 'In stock', value: 'InStock' },
            { label: 'Out of stock', value: 'OutOfStock' },
            { label: 'Pre-order', value: 'PreOrder' },
          ],
          defaultValue: 'InStock',
        }),
      }),
    },
    SoftwareApplication: {
      label: 'SoftwareApplication',
      schema: fields.object({
        name: fields.text({ label: 'Name' }),
        applicationCategory: fields.text({ label: 'Category' }),
        operatingSystem: fields.text({ label: 'Operating system' }),
        offersPrice: fields.text({ label: 'Price', defaultValue: '0' }),
        offersCurrency: fields.text({ label: 'Currency', defaultValue: 'USD' }),
      }),
    },
  },
  { label: 'Structured data' },
);

export default config({
  storage: { kind: 'local' },
  ui: {
    brand: { name: 'Zippet SEO' },
    navigation: {
      Routes: ['seo'],
      Content: ['faq'],
      Global: ['settings', 'redirects'],
    },
  },
  collections: {
    seo: collection({
      label: 'Route SEO',
      path: 'src/content/seo/*',
      slugField: 'route',
      format: { data: 'yaml' },
      entryLayout: 'form',
      columns: ['route'],
      schema: {
        // The slug IS the route segment: "index" -> /, "pricing" -> /pricing.
        route: fields.slug({
          name: {
            label: 'Route',
            description: 'Filename stem = route segment. "index" is the homepage.',
          },
        }),
        title: fields.text({
          label: 'Title',
          description: 'Run through the site title template.',
          defaultValue: '',
        }),
        titleOverride: fields.text({
          label: 'Title (exact)',
          description: 'Used verbatim, never templated. Wins over Title.',
          defaultValue: '',
        }),
        description: fields.text({ label: 'Meta description', multiline: true, defaultValue: '' }),
        canonical: fields.text({
          label: 'Canonical override',
          description: 'Empty derives it from the site URL + route.',
          defaultValue: '',
        }),
        routeOverride: fields.text({ label: 'Route override', defaultValue: '' }),
        robots,
        og: fields.object(
          {
            type: fields.select({
              label: 'Type',
              options: [
                { label: 'website', value: 'website' },
                { label: 'article', value: 'article' },
                { label: 'product', value: 'product' },
                { label: 'profile', value: 'profile' },
              ],
              defaultValue: 'website',
            }),
            title: fields.text({ label: 'Title', defaultValue: '' }),
            description: fields.text({ label: 'Description', multiline: true, defaultValue: '' }),
            image: fields.text({ label: 'Image', defaultValue: '' }),
            imageAlt: fields.text({ label: 'Image alt', defaultValue: '' }),
          },
          { label: 'Open Graph', description: 'Empty fields inherit from the resolved page values.' },
        ),
        twitter: fields.object(
          {
            card: fields.select({
              label: 'Card',
              options: [
                { label: 'inherit', value: '' },
                { label: 'summary', value: 'summary' },
                { label: 'summary_large_image', value: 'summary_large_image' },
                { label: 'app', value: 'app' },
                { label: 'player', value: 'player' },
              ],
              defaultValue: '',
            }),
            image: fields.text({ label: 'Image', defaultValue: '' }),
            creator: fields.text({ label: 'Creator', defaultValue: '' }),
          },
          { label: 'Twitter' },
        ),
        alternates: fields.array(
          fields.object({
            hreflang: fields.text({ label: 'hreflang' }),
            href: fields.text({ label: 'href' }),
          }),
          { label: 'Alternates (hreflang)', itemLabel: (p) => p.fields.hreflang.value },
        ),
        sitemap: fields.object(
          {
            include: fields.checkbox({ label: 'Include in sitemap', defaultValue: true }),
            priority: fields.number({ label: 'Priority', defaultValue: 0.5 }),
            changefreq: fields.select({
              label: 'Change frequency',
              options: (
                ['always', 'hourly', 'daily', 'weekly', 'monthly', 'yearly', 'never'] as const
              ).map((v) => ({ label: v, value: v })),
              defaultValue: 'weekly',
            }),
            lastmod: fields.text({ label: 'Last modified (YYYY-MM-DD)', defaultValue: '' }),
          },
          { label: 'Sitemap' },
        ),
        structuredData,
      },
    }),

    faq: collection({
      label: 'FAQ sets',
      path: 'src/content/faq/*',
      slugField: 'source',
      format: { data: 'yaml' },
      schema: {
        source: fields.slug({ name: { label: 'Source name' } }),
        items: fields.array(
          fields.object({
            id: fields.text({ label: 'Id' }),
            question: fields.text({ label: 'Question' }),
            answer: fields.text({ label: 'Answer', multiline: true }),
          }),
          { label: 'Questions', itemLabel: (p) => p.fields.question.value },
        ),
      },
    }),
  },

  singletons: {
    settings: singleton({
      label: 'Site settings',
      path: 'src/content/site/settings',
      format: { data: 'yaml' },
      schema: {
        name: fields.text({ label: 'Site name' }),
        legalName: fields.text({ label: 'Legal name', defaultValue: '' }),
        url: fields.url({
          label: 'Production origin',
          description: 'Must match `site:` in astro.config.ts — the build fails if they differ.',
        }),
        locale: fields.text({ label: 'Locale', defaultValue: 'en-US' }),
        localeOg: fields.text({ label: 'OG locale', defaultValue: 'en_US' }),
        titleTemplate: fields.text({ label: 'Title template', defaultValue: '%s' }),
        defaultTitle: fields.text({ label: 'Default title' }),
        defaultDescription: fields.text({ label: 'Default description', multiline: true }),
        defaultOgImage: fields.object(
          {
            src: fields.text({ label: 'Src', defaultValue: '' }),
            width: fields.integer({ label: 'Width', validation: { isRequired: false } }),
            height: fields.integer({ label: 'Height', validation: { isRequired: false } }),
            alt: fields.text({ label: 'Alt', defaultValue: '' }),
            type: fields.text({ label: 'MIME type', defaultValue: '' }),
          },
          { label: 'Default OG image' },
        ),
        twitter: fields.object(
          {
            site: fields.text({ label: '@site', defaultValue: '' }),
            creator: fields.text({ label: '@creator', defaultValue: '' }),
            defaultCard: fields.select({
              label: 'Default card',
              options: [
                { label: 'summary', value: 'summary' },
                { label: 'summary_large_image', value: 'summary_large_image' },
                { label: 'app', value: 'app' },
                { label: 'player', value: 'player' },
              ],
              defaultValue: 'summary_large_image',
            }),
          },
          { label: 'Twitter' },
        ),
        organization: fields.object(
          {
            logo: fields.text({ label: 'Logo', defaultValue: '' }),
            logoWidth: fields.integer({ label: 'Logo width', validation: { isRequired: false } }),
            logoHeight: fields.integer({ label: 'Logo height', validation: { isRequired: false } }),
            email: fields.text({ label: 'Email', defaultValue: '' }),
            foundingDate: fields.text({ label: 'Founding date', defaultValue: '' }),
            sameAs: fields.array(fields.text({ label: 'Profile URL' }), {
              label: 'sameAs (social profiles)',
              itemLabel: (p) => p.value,
            }),
          },
          { label: 'Organization (JSON-LD)' },
        ),
        website: fields.object(
          {
            searchAction: fields.text({
              label: 'Search action',
              description: 'e.g. /search?q={search_term_string} — empty disables it.',
              defaultValue: '',
            }),
          },
          { label: 'WebSite (JSON-LD)' },
        ),
        analytics: fields.object(
          {
            umami: fields.object(
              {
                enabled: fields.checkbox({ label: 'Enabled', defaultValue: false }),
                websiteId: fields.text({
                  label: 'Website ID',
                  description: 'Empty disables the tracker even when Enabled is on.',
                  defaultValue: '',
                }),
                scriptUrl: fields.text({
                  label: 'Script URL',
                  description: 'Change this to self-host instead of using Umami Cloud.',
                  defaultValue: 'https://cloud.umami.is/script.js',
                }),
                domains: fields.array(fields.text({ label: 'Hostname' }), {
                  label: 'Domains',
                  description: 'Empty derives the hostname from the site origin above.',
                  itemLabel: (p) => p.value,
                }),
                excludeRoutes: fields.array(fields.text({ label: 'Pathname' }), {
                  label: 'Excluded routes',
                  description: 'Pathnames that never report, e.g. /styleguide.',
                  itemLabel: (p) => p.value,
                }),
                tag: fields.text({
                  label: 'Tag',
                  description: 'Groups events under a name for filtering or A/B tests.',
                  defaultValue: '',
                }),
                respectDoNotTrack: fields.checkbox({
                  label: 'Respect Do Not Track',
                  defaultValue: false,
                }),
                excludeSearch: fields.checkbox({
                  label: 'Exclude URL search params',
                  defaultValue: false,
                }),
              },
              { label: 'Umami' },
            ),
          },
          {
            label: 'Analytics',
            description:
              'Never emitted by `astro dev` — run PUBLIC_UMAMI_DEV=1 pnpm dev to test locally.',
          },
        ),
        verification: fields.object(
          {
            google: fields.text({ label: 'Google', defaultValue: '' }),
            bing: fields.text({ label: 'Bing', defaultValue: '' }),
            pinterest: fields.text({ label: 'Pinterest', defaultValue: '' }),
            yandex: fields.text({ label: 'Yandex', defaultValue: '' }),
          },
          { label: 'Search-console verification' },
        ),
        robots: fields.object(
          {
            groups: fields.array(
              fields.object({
                userAgent: fields.array(fields.text({ label: 'User-agent' }), {
                  label: 'User-agents',
                  itemLabel: (p) => p.value,
                }),
                allow: fields.array(fields.text({ label: 'Allow' }), { label: 'Allow' }),
                disallow: fields.array(fields.text({ label: 'Disallow' }), { label: 'Disallow' }),
                crawlDelay: fields.integer({
                  label: 'Crawl delay',
                  validation: { isRequired: false },
                }),
              }),
              { label: 'Groups' },
            ),
            extraSitemaps: fields.array(fields.text({ label: 'Sitemap URL' }), {
              label: 'Extra sitemaps',
            }),
            host: fields.text({ label: 'Host', defaultValue: '' }),
          },
          {
            label: 'robots.txt',
            description:
              'Disallow stops a URL being FETCHED. To keep a page out of the index, ' +
              'use noindex on its route record instead — a disallowed page never ' +
              'gets crawled, so the crawler never sees the noindex.',
          },
        ),
      },
    }),

    redirects: singleton({
      label: 'Redirects',
      path: 'src/data/redirects',
      format: { data: 'yaml' },
      schema: {
        // The file is a bare array; Keystatic needs a named field, so the whole
        // document is modelled as one. See src/data/redirects.yaml for why this
        // lives outside src/content/.
        rules: fields.array(
          fields.object({
            from: fields.text({ label: 'From' }),
            to: fields.text({ label: 'To' }),
            status: fields.select({
              label: 'Status',
              options: [
                { label: '301 permanent', value: '301' },
                { label: '302 found', value: '302' },
                { label: '307 temporary', value: '307' },
                { label: '308 permanent', value: '308' },
              ],
              defaultValue: '301',
            }),
          }),
          { label: 'Rules', itemLabel: (p) => `${p.fields.from.value} → ${p.fields.to.value}` },
        ),
      },
    }),
  },
});
