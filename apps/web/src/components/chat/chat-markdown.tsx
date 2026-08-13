import { cn } from "@/lib/utils";
import { code } from "@streamdown/code";
import { math } from "@streamdown/math";
import type { MermaidConfig } from "@streamdown/mermaid";
import { mermaid } from "@streamdown/mermaid";
import { memo } from "react";
import type { Components, PluginConfig } from "streamdown";
import {
  Streamdown,
  TableCopyDropdown,
  TableDownloadDropdown,
} from "streamdown";

const NATURAL_SIZE_DIAGRAMS = [
  "architecture",
  "block",
  "c4",
  "class",
  "er",
  "flowchart",
  "gantt",
  "gitGraph",
  "journey",
  "kanban",
  "mindmap",
  "packet",
  "quadrantChart",
  "requirement",
  "sequence",
  "state",
  "timeline",
] as const satisfies readonly (keyof MermaidConfig)[];

const mermaidConfig: MermaidConfig = {
  // `Object.fromEntries` types its result as an index signature, so it has to be spread
  // first and cast — otherwise it widens every key it might collide with, including
  // `theme` (which then fails against mermaid's literal union). Declaring `theme` after
  // the spread keeps its literal type.
  ...(Object.fromEntries(
    NATURAL_SIZE_DIAGRAMS.map((key) => [key, { useMaxWidth: false }]),
  ) as MermaidConfig),
  // `neutral` rather than a token-mapped `base`: mermaid derives shades from
  // `themeVariables` with real colour arithmetic, so it cannot take `var(--color-*)` — a
  // faithful mapping would mean resolving every token to a literal at runtime and
  // re-rendering on theme change, which the memo below deliberately prevents. `neutral`
  // is greyscale, so it reads as a neutral card on both themes, unlike the lavender
  // default. Revisit if diagrams become common enough to be worth it.
  theme: "neutral",
};

const components: Components = {
  a: "a",
  blockquote: "blockquote",
  em: "em",
  h1: "h1",
  h2: "h2",
  h3: "h3",
  h4: "h4",
  h5: "h5",
  h6: "h6",
  hr: "hr",
  img: "img",
  // `inlineCode` is a Streamdown extension, not a real tag, so its type only
  // accepts a component — a bare `"code"` string won't do.
  inlineCode: ({ node: _node, ...props }) => <code {...props} />,
  li: "li",
  ol: "ol",
  // Not cosmetic: Streamdown's `strong` renders a `<span>` with a weight utility, so
  // dropping this would cost the `<strong>` element itself, not just the styling.
  strong: "strong",
  // Not cosmetic either: Streamdown puts an absolute `text-sm` on both, which overrides
  // typeset's relative `0.75em` and leaves GFM footnote markers oversized.
  sub: "sub",
  sup: "sup",

  table: (({ node: _node, ...props }) => (
    <div
      className="typeset-scroll group relative"
      data-streamdown="table-wrapper"
    >
      <table {...props} />
      <div className="absolute top-1 right-1 flex gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
        <TableCopyDropdown />
        <TableDownloadDropdown />
      </div>
    </div>
  )) as Components["table"],
  tbody: "tbody",
  td: "td",
  th: "th",
  thead: "thead",
  tr: "tr",
  ul: "ul",
};

export const ChatMarkdown = memo(
  ({
    text,
    isAnimating,
    preset = "typeset-notes",
    className,
  }: {
    text: string;
    /** True while this turn is still streaming. */
    isAnimating?: boolean;
    /** A typeset preset class from `index.css` — sets the size, rhythm and faces. */
    preset?: "typeset-notes" | "typeset-reasoning" | "typeset-tool";
    className?: string;
  }) => (
    <div className={cn("typeset", preset, "w-full", className)}>
      <Streamdown
        animated={{ animation: "fadeIn", duration: 150, sep: "word" }}
        caret="block"
        components={components}
        controls={{
          code: { copy: true, download: false },
          mermaid: {
            copy: false,
            download: true,
            fullscreen: true,
            panZoom: true,
          },
          table: true,
        }}
        isAnimating={isAnimating}
        lineNumbers={false}
        mermaid={{ config: mermaidConfig }}
        plugins={{ code: code as PluginConfig["code"], math, mermaid }}
      >
        {text}
      </Streamdown>
    </div>
  ),

  (previous, next) =>
    previous.text === next.text &&
    previous.isAnimating === next.isAnimating &&
    previous.preset === next.preset &&
    previous.className === next.className,
);

ChatMarkdown.displayName = "ChatMarkdown";
