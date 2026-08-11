import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core";
import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";

export const folder = sqliteTable(
  "folder",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    // Deleting a folder takes the folders nested inside it with it. Saves are not
    // touched — they fall back to unfiled via `save.folder_id`'s own rule.
    parentId: text("parent_id").references((): AnySQLiteColumn => folder.id, {
      onDelete: "cascade",
    }),

    name: text("name").notNull(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  // No unique name constraint: SQLite treats every NULL parent as distinct, so it
  // would apply to nested folders and silently skip the root ones.
  (table) => [index("folder_user_parent_idx").on(table.userId, table.parentId)],
);

export type Folder = typeof folder.$inferSelect;
export type NewFolder = typeof folder.$inferInsert;
