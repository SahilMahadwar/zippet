import type { Save } from "@/db/schema/save";

const FETCH_TIMEOUT_MS = 15_000;
const MAX_FETCHED_BYTES = 400_000;
const MAX_CONTENT_CHARS = 12_000;

const USER_AGENT = "Moss/1.0 (+https://moss.sahil.id)";

export async function fetchText(url: string) {
  const response = await fetch(url, {
    headers: {
      "user-agent": USER_AGENT,
      accept: "text/html,text/plain,text/markdown;q=0.9,*/*;q=0.8",
    },
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    redirect: "follow",
  });

  if (!response.ok) {
    throw new Error(`fetch ${response.status} ${response.statusText}`);
  }

  const raw = await response.text();
  return raw.slice(0, MAX_FETCHED_BYTES);
}

function htmlToText(html: string) {
  return html
    .replace(/<(script|style|noscript|svg|head)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(nav|header|footer|aside)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<\/(p|div|li|h[1-6]|br|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/[ \t ]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

function repoPathFrom(url: string) {
  try {
    const { hostname, pathname } = new URL(url);
    if (!hostname.endsWith("github.com")) return null;
    const [owner, repo] = pathname.split("/").filter(Boolean);
    if (!owner || !repo) return null;
    return `${owner}/${repo}`;
  } catch {
    return null;
  }
}

export async function githubReadme(url: string) {
  const path = repoPathFrom(url);
  if (!path) return null;

  for (const branch of ["HEAD", "main", "master"]) {
    try {
      return await fetchText(
        `https://raw.githubusercontent.com/${path}/${branch}/README.md`,
      );
    } catch {
      // Try the next ref;
    }
  }
  return null;
}

/**
 * A video's spoken content. Nothing supplies it yet: YouTube's caption endpoints
 * need a signed request that changes shape often, and this is the fragile
 * per-source scraping the extension already suffers from, so it is not worth
 * adding until there is a source stable enough to rely on. Until then a video
 * summarizes from its title, channel and description, which the caller falls
 * back to on null.
 */
async function transcriptFor(_save: Save): Promise<string | null> {
  return null;
}

function sourceDataText(save: Save) {
  const data = save.sourceData;
  if (!data) return null;

  switch (data.sourceType) {
    case "linkedin":
      return data.postText ?? null;
    case "x":
      return data.threadText ?? null;
    case "reddit":
      return data.body ?? null;
    case "youtube":
      return data.channel ? `Channel: ${data.channel}` : null;
    case "github":
      return data.description ?? null;
    case "article":
      return data.publication ? `Publication: ${data.publication}` : null;
    default:
      return null;
  }
}

export async function contentFor(save: Save): Promise<string> {
  const fallback = [save.title, save.previewText, sourceDataText(save)]
    .filter(Boolean)
    .join("\n\n");

  try {
    if (save.sourceType === "github") {
      const readme = await githubReadme(save.canonicalUrl);
      if (readme) return readme.slice(0, MAX_CONTENT_CHARS);
      return fallback;
    }

    if (save.sourceType === "article") {
      const text = htmlToText(await fetchText(save.canonicalUrl));

      if (text.length > fallback.length)
        return text.slice(0, MAX_CONTENT_CHARS);
      return fallback;
    }

    if (save.sourceType === "youtube") {
      const transcript = await transcriptFor(save);
      if (transcript) return transcript.slice(0, MAX_CONTENT_CHARS);
      return fallback;
    }
  } catch {
    return fallback;
  }

  return fallback.slice(0, MAX_CONTENT_CHARS);
}
