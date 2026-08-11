import { commonCapture, text, truncate } from "./base";
import type { Adapter, Capture } from "./types";

function permalink(post: HTMLElement) {
  const link = post.querySelector<HTMLAnchorElement>(
    'a[href*="/status/"]:has(time)',
  );
  return link?.href;
}

function threadText(post: HTMLElement) {
  const parts = [...post.querySelectorAll('[data-testid="tweetText"]')]
    .map((part) => text(part))
    .filter(Boolean);
  return parts.join("\n\n") || undefined;
}

function fromTweet(post: HTMLElement): Capture | null {
  const href = permalink(post);
  if (!href) return null;

  const url = new URL(href);
  const handle = url.pathname.split("/").filter(Boolean)[0];
  const body = threadText(post);
  const displayName = text(post.querySelector('[data-testid="User-Name"]'))
    ?.split("\n")[0]
    ?.trim();

  return {
    url: url.href,
    sourceType: "x",
    // A post has no title of its own, so the opening line stands in for one.
    title: truncate(body, 120) ?? `Post by @${handle}`,
    author: displayName ?? (handle ? `@${handle}` : undefined),
    previewText: truncate(body),
    previewImageUrl:
      post.querySelector<HTMLImageElement>('[data-testid="tweetPhoto"] img')
        ?.src ?? undefined,
    sourceData: {
      sourceType: "x",
      threadText: truncate(body, 8000),
      handle: handle ? `@${handle}` : undefined,
    },
  };
}

export const x: Adapter = {
  sourceType: "x",

  matches: (url) =>
    url.hostname === "x.com" ||
    url.hostname.endsWith(".x.com") ||
    url.hostname === "twitter.com" ||
    url.hostname.endsWith(".twitter.com"),

  // A status pge is itself a list of tweets the focused post plus replies
  // so the per-post button covers detail pages without a separate path.
  feed: {
    selector: 'article[data-testid="tweet"]',
    extract: fromTweet,
  },

  page: (doc, url) => ({ ...commonCapture(doc, url, "x") }),
};
