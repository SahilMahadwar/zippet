import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { save } from "./save";

export const MEMBERSHIP_SOURCES = ["auto", "manual"] as const;

export type MembershipSource = (typeof MEMBERSHIP_SOURCES)[number];

export const tag = sqliteTable(
  "tag",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    name: text("name").notNull(),
    slug: text("slug").notNull(),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("tag_user_slug_idx").on(table.userId, table.slug),
    index("tag_user_name_idx").on(table.userId, table.name),
  ],
);

export const saveTag = sqliteTable(
  "save_tag",
  {
    saveId: text("save_id")
      .notNull()
      .references(() => save.id, { onDelete: "cascade" }),
    tagId: text("tag_id")
      .notNull()
      .references(() => tag.id, { onDelete: "cascade" }),

    // Whether the pipeline or the user put this tag on this save. It belongs here
    // rather than on `tag` because the same tag can be generated for one save and
    // typed by hand onto another.
    source: text("source", { enum: MEMBERSHIP_SOURCES })
      .notNull()
      .default("manual"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.saveId, table.tagId] }),
    // The primary key already covers save-first lookups; this covers the other
    // direction — counting a tag and listing what carries it.
    index("save_tag_tag_idx").on(table.tagId),
  ],
);

export function tagSlug(name: string) {
  return name.trim().toLowerCase();
}

export type Tag = typeof tag.$inferSelect;
export type NewTag = typeof tag.$inferInsert;
export type SaveTag = typeof saveTag.$inferSelect;
