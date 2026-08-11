import { commonCapture, text, truncate } from "./base";
import type { Adapter, Capture } from "./types";

function fromShredditPost(post: HTMLElement): Capture | null {
  const permalink = post.getAttribute("permalink");
  if (!permalink) return null;

  const subreddit = post
    .getAttribute("subreddit-prefixed-name")
    ?.replace(/^r\//, "");

  return {
    url: new URL(permalink, "https://www.reddit.com").href,
    sourceType: "reddit",
    title: post.getAttribute("post-title")?.trim() || permalink,
    author: post.getAttribute("author") ?? undefined,
    previewText: truncate(text(post.querySelector('[slot="text-body"]'))),
    previewImageUrl:
      post.querySelector<HTMLImageElement>('[slot="thumbnail"] img')?.src ??
      undefined,
    sourceData: {
      sourceType: "reddit",
      subreddit,
      body: truncate(text(post.querySelector('[slot="text-body"]')), 4000),
    },
  };
}

function fromOldReddit(post: HTMLElement): Capture | null {
  const permalink = post.getAttribute("data-permalink");
  if (!permalink) return null;

  return {
    url: new URL(permalink, "https://www.reddit.com").href,
    sourceType: "reddit",
    title: text(post.querySelector("a.title")) || permalink,
    author: post.getAttribute("data-author") ?? undefined,
    previewText: truncate(text(post.querySelector(".usertext-body"))),
    sourceData: {
      sourceType: "reddit",
      subreddit: post.getAttribute("data-subreddit") ?? undefined,
      body: truncate(text(post.querySelector(".usertext-body")), 4000),
    },
  };
}

export const reddit: Adapter = {
  sourceType: "reddit",

  matches: (url) =>
    url.hostname === "reddit.com" || url.hostname.endsWith(".reddit.com"),

  feed: {
    selector: "shreddit-post, div.thing[data-permalink]",
    extract: (post) =>
      post.tagName.toLowerCase() === "shreddit-post"
        ? fromShredditPost(post)
        : fromOldReddit(post),
  },

  // Reddit pages that aren't posts at all — a wiki page, a user's about page.
  page: (doc, url) => ({ ...commonCapture(doc, url, "reddit") }),
};
