import { commonCapture, metaContent, parseCount, text } from "./base";
import type { Adapter } from "./types";

function splitOgTitle(ogTitle: string | undefined) {
  const match = /^GitHub\s+-\s+([^:]+?)(?::\s*(.*))?$/.exec(ogTitle ?? "");
  return { repo: match?.[1]?.trim(), description: match?.[2]?.trim() };
}

function primaryLanguage(doc: Document) {
  const link = doc.querySelector<HTMLAnchorElement>('a[href*="/search?l="]');
  if (!link) return undefined;
  return (
    text(link.querySelector('[itemprop="keywords"]')) ??
    new URL(link.href, "https://github.com").searchParams.get("l") ??
    undefined
  );
}

function starCount(doc: Document) {
  const counter =
    doc.querySelector("#repo-stars-counter-star") ??
    doc.querySelector('a[href$="/stargazers"] .Counter');
  // The rendered text is abbreviated ("129k"); the title attribute is exact.
  return parseCount(counter?.getAttribute("title") ?? text(counter));
}

export const github: Adapter = {
  sourceType: "github",

  matches: (url) => url.hostname === "github.com",

  page(doc, url) {
    const path = url.pathname.split("/").filter(Boolean);
    const fromPath = path.length >= 2 ? `${path[0]}/${path[1]}` : undefined;
    const { repo, description } = splitOgTitle(
      metaContent(doc, "og:title", "twitter:title"),
    );

    return {
      ...commonCapture(doc, url, "github"),
      author: path[0],
      sourceData: {
        sourceType: "github",
        repo: repo ?? fromPath,
        description:
          description ?? metaContent(doc, "og:description", "description"),
        language: primaryLanguage(doc),
        stars: starCount(doc),
      },
    };
  },
};
