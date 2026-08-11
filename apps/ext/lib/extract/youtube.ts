import { commonCapture, metaContent, text, truncate } from "./base";
import type { Adapter, Capture } from "./types";

function videoId(url: URL) {
  if (url.hostname === "youtu.be") {
    return url.pathname.split("/").filter(Boolean)[0];
  }
  const path = url.pathname.split("/").filter(Boolean);
  if (path[0] === "shorts" || path[0] === "embed" || path[0] === "live") {
    return path[1];
  }
  return url.searchParams.get("v") ?? undefined;
}

//YouTube's microformat publishes ISO 8601 durations  "PT4M13S"
function parseIsoDuration(value: string | undefined) {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(value ?? "");
  if (!match) return undefined;
  const [hours, minutes, seconds] = [match[1], match[2], match[3]].map(Number);
  const total = (hours || 0) * 3600 + (minutes || 0) * 60 + (seconds || 0);
  return total || undefined;
}

// Fallback for when the microformat is missing: the player's own "4:13"
function parseClockDuration(value: string | undefined) {
  if (!value || !/^\d+(:\d{2})+$/.test(value)) return undefined;
  return value
    .split(":")
    .map(Number)
    .reduce((total, part) => total * 60 + part);
}

export const youtube: Adapter = {
  sourceType: "youtube",

  matches: (url) =>
    url.hostname === "youtu.be" ||
    url.hostname === "youtube.com" ||
    url.hostname.endsWith(".youtube.com"),

  page(doc, url) {
    const id = videoId(url);
    const common: Capture = commonCapture(doc, url, "youtube");

    const channel =
      doc
        .querySelector<HTMLLinkElement>(
          'span[itemprop="author"] link[itemprop="name"]',
        )
        ?.getAttribute("content") ??
      text(doc.querySelector("#owner #channel-name a")) ??
      common.author;

    return {
      ...common,
      author: channel,
      previewText: truncate(
        text(doc.querySelector("#description-inline-expander")) ??
          common.previewText,
      ),
      sourceData: {
        sourceType: "youtube",
        channel,
        durationSeconds:
          parseIsoDuration(metaContent(doc, "duration")) ??
          parseClockDuration(text(doc.querySelector(".ytp-time-duration"))),
        // Derived rather than scraped: the thumbnail URL is a function of the
        // video id, so it survives any markup change.
        thumbnailUrl: id
          ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
          : common.previewImageUrl,
      },
    };
  },
};
