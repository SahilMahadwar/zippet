import type { SourceType } from "@/db/schema/save";

// Params that identify a share, a click or a campaign — never the content.
const TRACKING_PARAMS = new Set([
  "fbclid",
  "gclid",
  "igshid",
  "mc_cid",
  "mc_eid",
  "ref",
  "ref_src",
  "ref_url",
  "share_id",
  "si",
]);

function isTrackingParam(name: string) {
  return name.startsWith("utm_") || TRACKING_PARAMS.has(name);
}

function stripGlobals(url: URL) {
  url.protocol = "https:";
  url.hostname = url.hostname.toLowerCase().replace(/^www\./, "");
  url.hash = "";
  url.port = "";
  url.username = "";
  url.password = "";

  for (const name of [...url.searchParams.keys()]) {
    if (isTrackingParam(name)) url.searchParams.delete(name);
  }
  // Sorted so ?a=1&b=2 and ?b=2&a=1 are one URL.
  url.searchParams.sort();

  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.replace(/\/+$/, "");
  }

  return url;
}

function segments(url: URL) {
  return url.pathname.split("/").filter(Boolean);
}

function build(host: string, pathname: string, search = "") {
  return `https://${host}${pathname}${search}`;
}

function canonicalizeYoutube(url: URL) {
  const path = segments(url);
  const videoId =
    url.hostname === "youtu.be"
      ? path[0]
      : path[0] === "shorts" || path[0] === "embed" || path[0] === "live"
        ? path[1]
        : url.searchParams.get("v");

  // A URL that names no video (a channel, the home feed) keeps its own path.
  if (!videoId) return build("youtube.com", url.pathname, url.search);
  return build("youtube.com", "/watch", `?v=${videoId}`);
}

function canonicalizeX(url: URL) {
  const path = segments(url);
  const statusAt = path.indexOf("status");
  if (statusAt < 1 || !path[statusAt + 1]) {
    return build("x.com", url.pathname, url.search);
  }
  // Everything past the id is a viewer route — /photo/1, /video/1, /analytics.
  return build("x.com", `/${path[statusAt - 1]}/status/${path[statusAt + 1]}`);
}

function canonicalizeReddit(url: URL) {
  const path = segments(url);
  const commentsAt = path.indexOf("comments");
  if (commentsAt < 2 || !path[commentsAt + 1]) {
    return build("reddit.com", url.pathname, url.search);
  }
  // Drops the title slug and any comment id after it: a comment permalink is
  // saved as the post it belongs to.
  return build(
    "reddit.com",
    `/r/${path[commentsAt - 1]}/comments/${path[commentsAt + 1]}`,
  );
}

function canonicalizeLinkedin(url: URL) {
  const activityId = /(?:activity[:-])(\d+)/.exec(url.pathname)?.[1];
  if (!activityId) return build("linkedin.com", url.pathname, url.search);
  return build("linkedin.com", `/feed/update/urn:li:activity:${activityId}`);
}

function canonicalizeGithub(url: URL) {
  const path = segments(url);
  // `/owner/repo`, and `/owner/repo/tree/<branch>` which renders the same page.
  const isRepoRoot =
    path.length === 2 || (path[2] === "tree" && path.length <= 4);

  if (path.length >= 2 && isRepoRoot) {
    return build("github.com", `/${path[0]}/${path[1]}`);
  }
  // Issues, pull requests and file paths are each their own thing to save.
  return build("github.com", url.pathname, url.search);
}

const PER_SOURCE: Partial<Record<SourceType, (url: URL) => string>> = {
  youtube: canonicalizeYoutube,
  x: canonicalizeX,
  reddit: canonicalizeReddit,
  linkedin: canonicalizeLinkedin,
  github: canonicalizeGithub,
};

/**
 * A page's own `rel=canonical` is only trusted within its registrable domain.
 * Any page can claim to be any URL, and honouring that across domains would let
 * one site overwrite another's save — or collide two users' unrelated captures.
 */
function registrableDomain(hostname: string) {
  return hostname.split(".").slice(-2).join(".");
}

function applyHint(captured: URL, hint: string) {
  try {
    const hinted = new URL(hint, captured);
    if (
      registrableDomain(hinted.hostname) ===
      registrableDomain(captured.hostname)
    ) {
      return hinted;
    }
  } catch {
    // A malformed canonical tag is not worth failing a save over.
  }
  return captured;
}

export function canonicalizeUrl(
  raw: string,
  options: { sourceType: SourceType; canonicalHint?: string },
) {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return raw;
  }

  if (options.canonicalHint) url = applyHint(url, options.canonicalHint);

  const normalized = stripGlobals(url);
  const perSource = PER_SOURCE[options.sourceType];
  return perSource
    ? perSource(normalized)
    : build(normalized.hostname, normalized.pathname, normalized.search);
}
