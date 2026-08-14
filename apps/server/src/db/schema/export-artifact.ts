import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";

export const EXPORT_FORMATS = [
  "json",
  "csv",
  "markdown",
  "html",
  "obsidian",
  "notion",
  "readwise",
] as const;

export type ExportFormat = (typeof EXPORT_FORMATS)[number];

export const exportArtifact = sqliteTable(
  "export_artifact",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    format: text("format", { enum: EXPORT_FORMATS }).notNull(),
    filename: text("filename").notNull(),
    objectKey: text("object_key").notNull(),
    byteSize: integer("byte_size").notNull(),
    saveCount: integer("save_count").notNull(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    // An export is a copy of the library sitting in object storage. Keeping it
    // forever multiplies the data at rest for no one's benefit, so it is swept.
    expiresAt: integer("expires_at", { mode: "timestamp" }).notNull(),
  },
  (table) => [
    index("export_artifact_user_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
    // Not user-scoped: the sweep drains globally, like the enrichment backlog.
    index("export_artifact_expires_at_idx").on(table.expiresAt),
  ],
);

export type ExportArtifact = typeof exportArtifact.$inferSelect;
export type NewExportArtifact = typeof exportArtifact.$inferInsert;
