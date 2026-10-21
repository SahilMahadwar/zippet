/**
 * Builds one schema.org `@graph` per page.
 *
 * Two decisions worth stating:
 *
 * 1. A single `@graph` with stable `@id` anchors, not one <script> per type.
 *    Separate blocks leave Google guessing which Organization an Article's
 *    `publisher` refers to; `@id` references make the relationship explicit and
 *    dedupe the org/website nodes across the site.
 *
 * 2. Typed builders driven by a discriminated union, not a raw JSON passthrough.
 *    An editor picks a block and fills a form; invalid schema.org fails the
 *    build. The `Raw` variant exists so the schema never blocks a launch.
 */
import { absolute } from './routes';
import type {
  FaqDoc,
  ResolvedSeo,
  SeoRecord,
  SiteSettings,
  StructuredDataBlock,
} from './types';

type Node = Record<string, unknown>;

const ORG = (s: SiteSettings) => `${s.url}/#organization`;
const SITE = (s: SiteSettings) => `${s.url}/#website`;
const PAGE = (canonical: string) => `${canonical}#webpage`;

/** Drop empty strings, nulls and empty arrays so the output stays readable. */
function compact(node: Node): Node {
  const out: Node = {};
  for (const [k, v] of Object.entries(node)) {
    if (v === '' || v === null || v === undefined) continue;
    if (Array.isArray(v) && v.length === 0) continue;
    out[k] = v;
  }
  return out;
}

/**
 * An Offer, or `''` when there is no price to state.
 *
 * compact() only reaches an object's own top-level keys, so a nested Offer
 * built unconditionally survives with empty `price`/`priceCurrency` -- which
 * Google reports as an error rather than ignoring. A product whose price is not
 * decided yet should carry no Offer at all.
 */
function offerNode(o: {
  price?: string;
  currency?: string;
  availability?: string;
  url?: string;
}): Node | '' {
  if (!o.price) return '';
  return compact({
    '@type': 'Offer',
    price: o.price,
    priceCurrency: o.currency ?? '',
    availability: o.availability ? `https://schema.org/${o.availability}` : '',
    url: o.url ?? '',
  });
}

function organizationNode(site: SiteSettings): Node {
  const org = site.organization;
  return compact({
    '@type': 'Organization',
    '@id': ORG(site),
    name: site.name,
    legalName: site.legalName,
    url: `${site.url}/`,
    email: org.email,
    foundingDate: org.foundingDate,
    logo: org.logo
      ? compact({
          '@type': 'ImageObject',
          '@id': `${site.url}/#logo`,
          url: absolute(org.logo, site.url),
          width: org.logoWidth,
          height: org.logoHeight,
        })
      : '',
    sameAs: org.sameAs,
  });
}

function websiteNode(site: SiteSettings): Node {
  return compact({
    '@type': 'WebSite',
    '@id': SITE(site),
    url: `${site.url}/`,
    name: site.name,
    description: site.defaultDescription,
    publisher: { '@id': ORG(site) },
    inLanguage: site.locale,
    potentialAction: site.website.searchAction
      ? {
          '@type': 'SearchAction',
          target: {
            '@type': 'EntryPoint',
            urlTemplate: absolute(site.website.searchAction, site.url),
          },
          'query-input': 'required name=search_term_string',
        }
      : '',
  });
}

function blockToNodes(
  block: StructuredDataBlock,
  ctx: { site: SiteSettings; seo: ResolvedSeo; faq: Record<string, FaqDoc> },
): Node[] {
  const { site, seo, faq } = ctx;

  switch (block.type) {
    case 'WebPage':
      return [
        compact({
          '@type': 'WebPage',
          '@id': PAGE(seo.canonical),
          url: seo.canonical,
          name: seo.title,
          description: seo.description,
          isPartOf: { '@id': SITE(site) },
          about: { '@id': ORG(site) },
          inLanguage: site.locale,
          primaryImageOfPage: seo.og.image
            ? { '@type': 'ImageObject', url: seo.og.image }
            : '',
        }),
      ];

    case 'FAQPage': {
      const doc = faq[block.source];
      if (!doc) {
        throw new Error(
          `[seo] structuredData FAQPage references src/content/faq/${block.source}.yml, which does not exist`,
        );
      }
      return [
        {
          '@type': 'FAQPage',
          '@id': `${seo.canonical}#faq`,
          isPartOf: { '@id': PAGE(seo.canonical) },
          mainEntity: doc.items.map((q) => ({
            '@type': 'Question',
            name: q.question,
            acceptedAnswer: { '@type': 'Answer', text: q.answer },
          })),
        },
      ];
    }

    case 'BreadcrumbList':
      return [
        {
          '@type': 'BreadcrumbList',
          '@id': `${seo.canonical}#breadcrumb`,
          itemListElement: block.items.map((item, i) => ({
            '@type': 'ListItem',
            position: i + 1,
            name: item.name,
            item: absolute(item.href, site.url),
          })),
        },
      ];

    case 'Article':
      return [
        compact({
          '@type': 'Article',
          '@id': `${seo.canonical}#article`,
          headline: block.headline || seo.title,
          description: seo.description,
          datePublished: block.datePublished,
          dateModified: block.dateModified ?? block.datePublished,
          author: { '@type': 'Person', name: block.authorName },
          publisher: { '@id': ORG(site) },
          isPartOf: { '@id': PAGE(seo.canonical) },
          mainEntityOfPage: { '@id': PAGE(seo.canonical) },
          image: block.image ? absolute(block.image, site.url) : seo.og.image,
          articleSection: block.section ?? '',
          keywords: block.tags,
          inLanguage: site.locale,
        }),
      ];

    case 'Product':
      return [
        compact({
          '@type': 'Product',
          '@id': `${seo.canonical}#product`,
          name: block.name,
          sku: block.sku ?? '',
          brand: block.brand ? { '@type': 'Brand', name: block.brand } : { '@id': ORG(site) },
          image: seo.og.image,
          description: seo.description,
          offers: offerNode({
            price: block.price,
            currency: block.currency,
            availability: block.availability,
            url: seo.canonical,
          }),
        }),
      ];

    case 'SoftwareApplication':
      return [
        compact({
          '@type': 'SoftwareApplication',
          '@id': `${seo.canonical}#software`,
          name: block.name,
          applicationCategory: block.applicationCategory,
          operatingSystem: block.operatingSystem,
          description: seo.description,
          url: seo.canonical,
          publisher: { '@id': ORG(site) },
          offers: offerNode({
            price: block.offersPrice,
            currency: block.offersCurrency,
          }),
        }),
      ];

    case 'Raw':
      return [block.json];
  }
}

export function buildGraph(args: {
  site: SiteSettings;
  seo: ResolvedSeo;
  record?: SeoRecord;
  faq: Record<string, FaqDoc>;
  extra?: Node[];
}): Node[] {
  const { site, seo, record, faq, extra = [] } = args;

  const nodes: Node[] = [organizationNode(site), websiteNode(site)];
  for (const block of record?.structuredData ?? []) {
    nodes.push(...blockToNodes(block, { site, seo, faq }));
  }
  return [...nodes, ...extra];
}

/**
 * `set:html` does not escape, which is what JSON-LD needs -- but that makes the
 * `</script>` break-out ours to handle. U+2028/2029 are legal JSON and illegal
 * JavaScript, so they have to go too.
 */
export function serializeGraph(graph: Node[]): string {
  return JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}
