import type { ExportData, ExportRow } from "./rows";

function cell(value: unknown) {
  if (value === null || value === undefined) return "";

  const text = value instanceof Date ? value.toISOString() : String(value);
  const safe = /^[=+\-@]/.test(text) ? `'${text}` : text;

  return `"${safe.replace(/"/g, '""')}"`;
}

export function csvDocument(headers: string[], rows: unknown[][]) {
  return [headers, ...rows].map((row) => row.map(cell).join(",")).join("\r\n");
}

const HEADERS = [
  "Title",
  "URL",
  "Source",
  "Author",
  "Status",
  "Favorite",
  "Tags",
  "Collections",
  "Folder",
  "Summary",
  "Saved",
  "Last opened",
];

function line(row: ExportRow) {
  return [
    row.title,
    row.canonicalUrl,
    row.sourceType,
    row.author,
    row.status,
    row.isFavorite ? "yes" : "no",
    row.tags.join(", "),
    row.collections.join(", "),
    row.folderPath,
    row.summary,
    row.savedAt,
    row.lastOpenedAt,
  ];
}

export function toCsv(data: ExportData) {
  return csvDocument(HEADERS, data.rows.map(line));
}
