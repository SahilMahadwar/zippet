import type { ExportFormat } from "@/db/schema/export-artifact";
import { toCsv } from "./csv";
import { toHtml } from "./html";
import { toJson } from "./json";
import { toMarkdown } from "./markdown";
import { toNotionBundle } from "./notion";
import { toObsidianVault } from "./obsidian";
import { toReadwiseCsv } from "./readwise";
import type { ExportData } from "./rows";

type Serializer = {
  extension: string;
  mimeType: string;
  build: (data: ExportData) => string | Uint8Array;
};

const SERIALIZERS: Record<ExportFormat, Serializer> = {
  json: {
    extension: "json",
    mimeType: "application/json",
    build: toJson,
  },
  csv: {
    extension: "csv",
    mimeType: "text/csv",
    build: toCsv,
  },
  markdown: {
    extension: "md",
    mimeType: "text/markdown",
    build: toMarkdown,
  },
  html: {
    extension: "html",
    mimeType: "text/html",
    build: toHtml,
  },
  obsidian: {
    extension: "zip",
    mimeType: "application/zip",
    build: toObsidianVault,
  },
  notion: {
    extension: "zip",
    mimeType: "application/zip",
    build: toNotionBundle,
  },
  readwise: {
    extension: "csv",
    mimeType: "text/csv",
    build: toReadwiseCsv,
  },
};

export type ExportOutput = {
  filename: string;
  mimeType: string;
  body: Uint8Array;
};

export function serialize(
  format: ExportFormat,
  data: ExportData,
): ExportOutput {
  const serializer = SERIALIZERS[format];
  const built = serializer.build(data);
  const day = data.exportedAt.toISOString().slice(0, 10);

  return {
    filename: `moss-${format}-${day}.${serializer.extension}`,
    mimeType: serializer.mimeType,
    body:
      typeof built === "string" ? new TextEncoder().encode(built) : built,
  };
}

export { collectExport, MAX_EXPORT_SAVES } from "./rows";
export type { ExportData, ExportRow } from "./rows";
