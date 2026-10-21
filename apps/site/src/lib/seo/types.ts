/**
 * Shared SEO types.
 *
 * Deliberately free of any `astro:content` import so this module can also be
 * pulled into `astro.config.ts`, which runs before the content layer exists.
 * The zod schemas in `./schema.ts` are the runtime source of truth; these are
 * the shapes they produce.
 */

export type MaxImagePreview = 'none' | 'standard' | 'large';
export type OgType = 'website' | 'article' | 'product' | 'profile';
export type TwitterCard = '' | 'summary' | 'summary_large_image' | 'app' | 'player';
export type ChangeFreq =
  | 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';

export interface RobotsRecord {
  index: boolean;
  follow: boolean;
  noarchive: boolean;
  nosnippet: boolean;
  noimageindex: boolean;
  notranslate: boolean;
  maxSnippet: number;
  maxImagePreview: MaxImagePreview;
  maxVideoPreview: number;
  unavailableAfter: string;
}

export interface Alternate {
  hreflang: string;
  href: string;
}

export interface SitemapRecord {
  include: boolean;
  priority: number;
  changefreq: ChangeFreq;
  lastmod: string;
}

export type StructuredDataBlock =
  | { type: 'WebPage' }
  | { type: 'FAQPage'; source: string }
  | { type: 'BreadcrumbList'; items: { name: string; href: string }[] }
  | {
      type: 'Article';
      headline?: string;
      datePublished: string;
      dateModified?: string;
      authorName: string;
      image?: string;
      section?: string;
      tags: string[];
    }
  | {
      type: 'Product';
      name: string;
      sku?: string;
      brand?: string;
      price: string;
      currency: string;
      availability: 'InStock' | 'OutOfStock' | 'PreOrder';
    }
  | {
      type: 'SoftwareApplication';
      name: string;
      applicationCategory: string;
      operatingSystem: string;
      offersPrice: string;
      offersCurrency: string;
    }
  | { type: 'Raw'; json: Record<string, unknown> };

export interface SeoRecord {
  title: string;
  titleOverride: string;
  description: string;
  canonical: string;
  routeOverride: string;
  robots: RobotsRecord;
  og: {
    type: OgType;
    title: string;
    description: string;
    image: string;
    imageAlt: string;
  };
  twitter: { card: TwitterCard; image: string; creator: string };
  alternates: Alternate[];
  sitemap: SitemapRecord;
  structuredData: StructuredDataBlock[];
}

export interface SiteSettings {
  name: string;
  legalName: string;
  url: string;
  locale: string;
  localeOg: string;
  titleTemplate: string;
  defaultTitle: string;
  defaultDescription: string;
  defaultOgImage: {
    src: string;
    width: number | null;
    height: number | null;
    alt: string;
    type: string;
  };
  twitter: { site: string; creator: string; defaultCard: Exclude<TwitterCard, ''> };
  organization: {
    logo: string;
    logoWidth: number | null;
    logoHeight: number | null;
    email: string;
    foundingDate: string;
    sameAs: string[];
  };
  website: { searchAction: string };
  analytics: {
    umami: {
      enabled: boolean;
      websiteId: string;
      scriptUrl: string;
      domains: string[];
      excludeRoutes: string[];
      tag: string;
      respectDoNotTrack: boolean;
      excludeSearch: boolean;
    };
  };
  verification: { google: string; bing: string; pinterest: string; yandex: string };
  robots: {
    groups: {
      userAgent: string[];
      allow: string[];
      disallow: string[];
      crawlDelay: number | null;
    }[];
    extraSitemaps: string[];
    host: string;
  };
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqDoc {
  items: FaqItem[];
}

/**
 * Page-level hints. Used twice, at opposite ends of the precedence chain:
 * as `fallback` (below the CMS record) and as `override` (above it).
 */
export interface SeoOverrides {
  title?: string;
  titleOverride?: string;
  description?: string;
  canonical?: string;
  noindex?: boolean;
  nofollow?: boolean;
  ogType?: OgType;
  ogImage?: string;
  twitterCard?: TwitterCard;
  jsonLd?: Record<string, unknown>[];
}

export interface ResolvedSeo {
  title: string;
  description: string;
  canonical: string;
  robotsContent: string;
  og: {
    type: OgType;
    title: string;
    description: string;
    url: string;
    siteName: string;
    locale: string;
    image: string;
    imageAlt: string;
    imageWidth: number | null;
    imageHeight: number | null;
    imageType: string;
  };
  twitter: {
    card: Exclude<TwitterCard, ''>;
    site: string;
    creator: string;
    title: string;
    description: string;
    image: string;
    imageAlt: string;
  };
  alternates: Alternate[];
  verification: SiteSettings['verification'];
}

export interface RedirectRule {
  from: string;
  to: string;
  status: 301 | 302 | 307 | 308;
}
