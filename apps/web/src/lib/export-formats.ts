export type ExportFormat =
  | "markdown"
  | "json"
  | "csv"
  | "html"
  | "obsidian"
  | "notion"
  | "readwise";

type FormatOption = { id: ExportFormat; label: string; hint: string };

export const FILE_FORMATS: FormatOption[] = [
  { id: "markdown", label: "Markdown", hint: "One .md document" },
  { id: "json", label: "JSON", hint: "Everything, including organization" },
  { id: "csv", label: "CSV", hint: "A row per save" },
  { id: "html", label: "HTML", hint: "A page you can open anywhere" },
];

export const APP_FORMATS: FormatOption[] = [
  { id: "obsidian", label: "Obsidian", hint: "A vault folder, zipped" },
  { id: "notion", label: "Notion", hint: "A database Notion can import" },
  { id: "readwise", label: "Readwise", hint: "Its highlight CSV" },
];

export const EXPORT_FORMATS = [...FILE_FORMATS, ...APP_FORMATS];
