import type { ExportData, ExportRow } from "./rows";

const SOURCE_LABELS: Record<ExportRow["sourceType"], string> = {
  linkedin: "LinkedIn",
  x: "X",
  youtube: "YouTube",
  reddit: "Reddit",
  github: "GitHub",
  article: "Article",
};

function day(date: Date) {
  return date.toISOString().slice(0, 10);
}

export function metaLine(row: ExportRow) {
  const parts = [SOURCE_LABELS[row.sourceType]];
  if (row.author) parts.push(row.author);
  parts.push(`saved ${day(row.savedAt)}`);
  return parts.join(" · ");
}

export function noteBody(row: ExportRow) {
  const blocks: string[] = [];

  if (row.summary) blocks.push(row.summary);
  else if (row.previewText) blocks.push(row.previewText);

  if (row.content) blocks.push(row.content);

  return blocks.join("\n\n");
}

function section(row: ExportRow) {
  const lines = [`## ${row.title}`, "", metaLine(row), "", row.canonicalUrl];

  if (row.tags.length) {
    lines.push("", `Tags: ${row.tags.join(", ")}`);
  }
  if (row.collections.length) {
    lines.push(`Collections: ${row.collections.join(", ")}`);
  }
  if (row.folderPath) {
    lines.push(`Folder: ${row.folderPath}`);
  }

  const body = noteBody(row);
  if (body) lines.push("", body);

  return lines.join("\n");
}

export function toMarkdown(data: ExportData) {
  const header = [
    "# Moss library",
    "",
    `${data.rows.length} saves · exported ${day(data.exportedAt)}`,
  ];

  if (data.truncated) {
    header.push("", "Only the most recent saves are included in this export.");
  }

  return [header.join("\n"), ...data.rows.map(section)].join("\n\n---\n\n");
}
