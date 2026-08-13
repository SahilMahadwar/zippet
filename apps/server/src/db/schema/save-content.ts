import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { save } from "./save";

export const CONTENT_SOURCES = ["extracted", "captured"] as const;

export type ContentSource = (typeof CONTENT_SOURCES)[number];

export const saveContent = sqliteTable("save_content", {
  saveId: text("save_id")
    .primaryKey()
    .references(() => save.id, { onDelete: "cascade" }),

  text: text("text").notNull(),

  // Where the text came from, so a later capture-time path can supersede a
  // server-side extraction of a page it could reach but the server could not.
  source: text("source", { enum: CONTENT_SOURCES })
    .notNull()
    .default("extracted"),

  extractedAt: integer("extracted_at", { mode: "timestamp" })
    .notNull()
    .$defaultFn(() => new Date()),
});

export type SaveContent = typeof saveContent.$inferSelect;
export type NewSaveContent = typeof saveContent.$inferInsert;
