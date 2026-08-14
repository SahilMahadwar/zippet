import { metaLine } from "./markdown";
import type { ExportData, ExportRow } from "./rows";

function escape(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function chips(label: string, values: string[]) {
  if (!values.length) return "";
  const items = values
    .map((value) => `<span class="chip">${escape(value)}</span>`)
    .join("");
  return `<p class="chips"><span class="chip-label">${label}</span>${items}</p>`;
}

function card(row: ExportRow) {
  const summary = row.summary ?? row.previewText;

  return `<article>
  <h2><a href="${escape(row.canonicalUrl)}">${escape(row.title)}</a></h2>
  <p class="meta">${escape(metaLine(row))}</p>
  ${summary ? `<p class="summary">${escape(summary)}</p>` : ""}
  ${chips("Tags", row.tags)}
  ${chips("Collections", row.collections)}
</article>`;
}

const STYLE = `
:root { color-scheme: light dark; --line: #d8d8d4; --muted: #6b6b66; }
body { margin: 0 auto; max-width: 44rem; padding: 3rem 1.25rem;
  font: 16px/1.6 ui-sans-serif, system-ui, sans-serif; }
header { border-bottom: 1px solid var(--line); margin-bottom: 2rem; padding-bottom: 1rem; }
h1 { font-size: 1.5rem; margin: 0 0 .25rem; }
h2 { font-size: 1.05rem; margin: 0 0 .35rem; }
a { color: inherit; }
article { border-bottom: 1px solid var(--line); padding: 1.25rem 0; }
.meta, .count { color: var(--muted); font-size: .85rem; margin: 0 0 .5rem; }
.summary { margin: .5rem 0; }
.chips { display: flex; flex-wrap: wrap; gap: .35rem; margin: .5rem 0 0; }
.chip { border: 1px solid var(--line); border-radius: 999px; font-size: .75rem;
  padding: .1rem .5rem; }
.chip-label { color: var(--muted); font-size: .75rem; padding-right: .25rem; }
@media (prefers-color-scheme: dark) { :root { --line: #33332f; --muted: #9a9a94; } }
`;

export function toHtml(data: ExportData) {
  const count = `${data.rows.length} saves · exported ${data.exportedAt
    .toISOString()
    .slice(0, 10)}`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Moss library</title>
<style>${STYLE}</style>
</head>
<body>
<header>
  <h1>Moss library</h1>
  <p class="count">${escape(count)}</p>
</header>
${data.rows.map(card).join("\n")}
</body>
</html>`;
}
