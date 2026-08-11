import { commonCapture, parseCount, text, truncate } from "./base";
import type { Adapter, Capture } from "./types";

const ACTIVITY_URN = /urn:li:activity:\d+/;

function activityUrn(post: HTMLElement) {
  const raw =
    post.getAttribute("data-urn") ??
    post.getAttribute("data-id") ??
    post.querySelector("[data-urn]")?.getAttribute("data-urn") ??
    "";
  return ACTIVITY_URN.exec(raw)?.[0];
}

function engagement(post: HTMLElement) {
  const counts = post.querySelector(".social-details-social-counts");

  const labelled = (...selectors: string[]) => {
    for (const selector of selectors) {
      const element = counts?.querySelector(selector);
      // The visible text is abbreviated; aria-label spells the number out.
      const value = parseCount(
        element?.getAttribute("aria-label") ?? text(element),
      );
      if (value !== undefined) return value;
    }
    return undefined;
  };

  return {
    reactions: labelled(
      ".social-details-social-counts__reactions-count",
      '[aria-label*="reaction" i]',
    ),
    comments: labelled(
      ".social-details-social-counts__comments",
      '[aria-label*="comment" i]',
    ),
    reposts: labelled('[aria-label*="repost" i]', '[aria-label*="share" i]'),
  };
}

function fromUpdate(post: HTMLElement): Capture | null {
  const urn = activityUrn(post);
  if (!urn) return null;

  const body = truncate(
    text(
      post.querySelector(
        ".update-components-text, .feed-shared-inline-show-more-text",
      ),
    ),
    8000,
  );
  const author = text(
    post.querySelector(".update-components-actor__title"),
  )?.split("\n")[0];

  return {
    url: `https://www.linkedin.com/feed/update/${urn}`,
    sourceType: "linkedin",
    title: truncate(body, 120) ?? (author ? `Post by ${author}` : urn),
    author,
    previewText: truncate(body),
    previewImageUrl:
      post.querySelector<HTMLImageElement>(
        ".update-components-image img, .update-components-article__image img",
      )?.src ?? undefined,
    sourceData: {
      sourceType: "linkedin",
      postText: body,
      ...engagement(post),
    },
  };
}

export const linkedin: Adapter = {
  sourceType: "linkedin",

  matches: (url) =>
    url.hostname === "linkedin.com" || url.hostname.endsWith(".linkedin.com"),

  feed: {
    selector:
      '[data-urn*="urn:li:activity:"], [data-id*="urn:li:activity:"], .feed-shared-update-v2',
    extract: fromUpdate,
  },

  // Newsletters, articles and profiles — LinkedIn pages that aren't posts.
  page: (doc, url) => ({ ...commonCapture(doc, url, "linkedin") }),
};
