import { safeFileName, zipText } from "./bundle";
import { csvDocument } from "./csv";
import { noteBody } from "./markdown";
import type { ExportData, ExportRow } from "./rows";

const DATABASE = "Moss Library";

const HEADERS = [
  "Name",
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
];

function databaseRow(row: ExportRow, name: string) {
  return [
    name,
    row.canonicalUrl,
    row.sourceType,
    row.author,
    row.status,
    row.isFavorite ? "Yes" : "No",
    row.tags.join(","),
    row.collections.join(","),
    row.folderPath,
    row.summary,
    row.savedAt.toISOString().slice(0, 10),
  ];
}

function page(row: ExportRow, name: string) {
  const body = noteBody(row);

  return [
    `# ${name}`,
    "",
    `[Open original](${row.canonicalUrl})`,
    ...(body ? ["", body] : []),
    "",
  ].join("\n");
}

export function toNotionBundle(data: ExportData) {
  const files: Record<string, string> = {};
  const taken = new Set<string>();
  const rows: unknown[][] = [];

  for (const row of data.rows) {
    const name = safeFileName(row.title, taken);
    rows.push(databaseRow(row, name));
    files[`${DATABASE}/${name}.md`] = page(row, name);
  }

  files[`${DATABASE}.csv`] = csvDocument(HEADERS, rows);

  return zipText(files);
}
