import type { SourceType } from "server";
import type { Capture } from "./types";

const PREVIEW_LIMIT = 400;
const WORDS_PER_MINUTE = 220;

export function metaContent(doc: Document, ...names: string[]) {
  for (const name of names) {
    const escaped = CSS.escape(name);
    const element = doc.querySelector<HTMLMetaElement>(
      `meta[property="${escaped}"], meta[name="${escaped}"], meta[itemprop="${escaped}"]`,
    );
    const content = element?.content?.trim();
    if (content) return content;
  }
  return undefined;
}

export function canonicalHint(doc: Document) {
  return (
    doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href ||
    undefined
  );
}

export function text(element: Element | null | undefined) {
  const value = (element as HTMLElement | null)?.innerText?.trim();
  return value || undefined;
}

export function truncate(value: string | undefined, limit = PREVIEW_LIMIT) {
  if (!value) return undefined;
  const collapsed = value.replace(/\s+/g, " ").trim();
  if (!collapsed) return undefined;
  return collapsed.length > limit
    ? `${collapsed.slice(0, limit - 1)}…`
    : collapsed;
}

/** Parses the abbreviated counts platforms render — "1.2K", "3.4M", "1,203". */
export function parseCount(value: string | undefined | null) {
  if (!value) return undefined;
  const match = /([\d.,]+)\s*([KMB])?/i.exec(value);
  if (!match?.[1]) return undefined;

  const digits = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(digits)) return undefined;

  const scale = { k: 1_000, m: 1_000_000, b: 1_000_000_000 }[
    match[2]?.toLowerCase() ?? ""
  ];
  return Math.round(scale ? digits * scale : digits);
}

export function readingTimeMinutes(body: string | undefined) {
  if (!body) return undefined;
  const words = body.split(/\s+/).filter(Boolean).length;
  if (!words) return undefined;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
}

export function commonCapture(
  doc: Document,
  url: URL,
  sourceType: SourceType,
): Capture {
  const title =
    metaContent(doc, "og:title", "twitter:title") ||
    doc.title.trim() ||
    url.hostname;

  return {
    url: url.href,
    sourceType,
    title: truncate(title, 300) ?? url.hostname,
    author: metaContent(doc, "article:author", "author", "twitter:creator"),
    previewText: truncate(
      metaContent(doc, "og:description", "twitter:description", "description"),
    ),
    previewImageUrl: metaContent(doc, "og:image", "twitter:image"),
    canonicalHint: canonicalHint(doc),
  };
}

export function captureArticle(doc: Document, url: URL): Capture {
  // `<article>` is the ideal hook but plenty of publications don't use it —
  // MDN, most docs sites — and reading time is worth more than purity.
  const body = text(
    doc.querySelector("article, main, [role='main'], #content"),
  );

  return {
    ...commonCapture(doc, url, "article"),
    sourceData: {
      sourceType: "article",
      publication:
        metaContent(doc, "og:site_name", "application-name") || url.hostname,
      readingTimeMinutes: readingTimeMinutes(body),
      heroImageUrl: metaContent(doc, "og:image", "twitter:image"),
    },
  };
}
