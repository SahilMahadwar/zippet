import { csvDocument } from "./csv";
import type { ExportData, ExportRow } from "./rows";

// Readwise's import reads these names and ignores their order. "Highlight" is
// the only one it requires; "Location" is left out because it only accepts an
// integer offset into a document, which a save has no equivalent of.
const HEADERS = ["Highlight", "Title", "Author", "URL", "Note", "Date"];

// Readwise turns a leading-dot word in a note into a tag, and like Obsidian it
// stops the tag at a space.
function inlineTags(names: string[]) {
  return names.map((name) => `.${name.trim().replace(/\s+/g, "-")}`).join(" ");
}

function timestamp(date: Date) {
  return date.toISOString().slice(0, 19).replace("T", " ");
}

function line(row: ExportRow) {
  const note = [inlineTags(row.tags), row.collections.join(", ")]
    .filter(Boolean)
    .join(" — ");

  return [
    row.summary ?? row.previewText ?? row.title,
    row.title,
    row.author,
    row.canonicalUrl,
    note,
    timestamp(row.savedAt),
  ];
}

export function toReadwiseCsv(data: ExportData) {
  return csvDocument(HEADERS, data.rows.map(line));
}
