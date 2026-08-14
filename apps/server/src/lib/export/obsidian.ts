import { safeFileName, zipText } from "./bundle";
import { noteBody } from "./markdown";
import type { ExportData, ExportRow } from "./rows";

const VAULT_DIR = "Moss";

function quoted(value: string) {
  return `"${value.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

// Obsidian tags cannot contain spaces, so a two-word tag has to be joined or it
// is silently not a tag at all.
function obsidianTag(name: string) {
  return name.trim().replace(/\s+/g, "-");
}

function frontmatter(row: ExportRow) {
  const fields: string[] = [
    `title: ${quoted(row.title)}`,
    `url: ${quoted(row.canonicalUrl)}`,
    `source: ${row.sourceType}`,
    `saved: ${row.savedAt.toISOString().slice(0, 10)}`,
    `status: ${row.status}`,
    `favorite: ${row.isFavorite}`,
  ];

  if (row.author) fields.push(`author: ${quoted(row.author)}`);
  if (row.folderPath) fields.push(`folder: ${quoted(row.folderPath)}`);
  if (row.tags.length) {
    fields.push(`tags: [${row.tags.map(obsidianTag).join(", ")}]`);
  }
  if (row.collections.length) {
    fields.push(`collections: [${row.collections.map(quoted).join(", ")}]`);
  }

  return ["---", ...fields, "---"].join("\n");
}

function note(row: ExportRow) {
  const body = noteBody(row);

  return [
    frontmatter(row),
    "",
    `# ${row.title}`,
    "",
    `[Open original](${row.canonicalUrl})`,
    ...(body ? ["", body] : []),
    "",
  ].join("\n");
}

export function toObsidianVault(data: ExportData) {
  const files: Record<string, string> = {};
  const taken = new Set<string>();
  const links: string[] = [];

  for (const row of data.rows) {
    const name = safeFileName(row.title, taken);
    files[`${VAULT_DIR}/${name}.md`] = note(row);
    links.push(`- [[${name}]]`);
  }

  files[`${VAULT_DIR}/Moss Library.md`] = [
    "# Moss Library",
    "",
    `${data.rows.length} saves · exported ${data.exportedAt
      .toISOString()
      .slice(0, 10)}`,
    "",
    ...links,
    "",
  ].join("\n");

  return zipText(files);
}
