import type { Save } from "@/db/schema/save";
import { fetchText, githubReadme } from "./content";

const DROP_SELECTORS = [
  "script",
  "style",
  "noscript",
  "svg",
  "iframe",
  "form",
  "button",
  "nav",
  "header",
  "footer",
  "aside",
  "figcaption",
  "[aria-hidden='true']",
  "[role='navigation']",
  "[role='banner']",
  "[role='complementary']",
  // Accessibility affordances and offscreen text live inside the content
  // container rather than in the chrome around it, so the structural rules
  // above never catch the "Skip to main content" otherwise becomes the
  // article's first line.
  "[class*='skip-link']",
  "[class*='skip_link']",
  "[class*='visually-hidden']",
  "[class*='sr-only']",
  "[hidden]",
  "template",
];

const BLOCK_SELECTORS = [
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "li",
  "blockquote",
  "pre",
];

function scoped(container: string, selectors: string[]) {
  return selectors.map((selector) => `${container} ${selector}`).join(", ");
}

const CONTAINERS = ["article", "main", "[role='main']", "#content", "body"];

const HEADING_LEVEL: Record<string, string> = {
  h1: "# ",
  h2: "## ",
  h3: "### ",
  h4: "#### ",
  h5: "##### ",
  h6: "###### ",
};

type Block = { tag: string; text: string };

async function collect(html: string, container: string) {
  const blocks: Block[] = [];
  let current: Block | null = null;
  let dropDepth = 0;

  const rewriter = new HTMLRewriter()
    .on(scoped(container, DROP_SELECTORS), {
      element(element) {
        dropDepth++;
        element.onEndTag(() => {
          dropDepth--;
        });
      },
    })
    .on(scoped(container, BLOCK_SELECTORS), {
      element(element) {
        if (dropDepth > 0) return;
        current = { tag: element.tagName.toLowerCase(), text: "" };
        blocks.push(current);
        element.onEndTag(() => {
          current = null;
        });
      },
      text(chunk) {
        if (dropDepth > 0 || !current) return;
        current.text += chunk.text;
      },
    });

  // The response is only a vehicle for the parser; nothing is sent anywhere.
  await rewriter.transform(new Response(html)).arrayBuffer();
  return blocks;
}

function render(blocks: Block[]) {
  const lines: string[] = [];

  for (const block of blocks) {
    const text = block.text.replace(/\s+/g, " ").trim();
    // Single words and stray punctuation are almost always chrome that slipped
    // through — a byline fragment, a share label, a bare bullet.
    if (text.length < 2) continue;

    const heading = HEADING_LEVEL[block.tag];
    if (heading) lines.push(`${heading}${text}`);
    else if (block.tag === "li") lines.push(`- ${text}`);
    else if (block.tag === "blockquote") lines.push(`> ${text}`);
    else lines.push(text);
  }

  return lines
    .join("\n\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const MAX_READABLE_CHARS = 200_000;

export async function extractArticle(html: string) {
  for (const container of CONTAINERS) {
    const blocks = await collect(html, container);
    const text = render(blocks);

    if (text.length >= 240) return text.slice(0, MAX_READABLE_CHARS);
  }
  return null;
}

function tidyMarkdown(markdown: string) {
  return markdown
    .split(/(```[\s\S]*?```)/g)
    .map((part) =>
      part.startsWith("```")
        ? part
        : part
            .replace(/<(img|br|hr|source)\b[^>]*\/?>/gi, "")
            .replace(/<\/?[a-z][^>]*>/gi, ""),
    )
    .join("")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export async function readableFor(row: Save): Promise<string | null> {
  const data = row.sourceData;

  switch (row.sourceType) {
    case "linkedin":
      return data?.sourceType === "linkedin" ? (data.postText ?? null) : null;
    case "x":
      return data?.sourceType === "x" ? (data.threadText ?? null) : null;
    case "reddit":
      return data?.sourceType === "reddit" ? (data.body ?? null) : null;
    case "github": {
      const readme = await githubReadme(row.canonicalUrl);
      return readme ? tidyMarkdown(readme) : null;
    }
    case "article":
      return extractArticle(await fetchText(row.canonicalUrl));
    default:
      // A video has no body to read; the reader shows its thumbnail and
      // summary and sends people to the source to watch it.
      return null;
  }
}
