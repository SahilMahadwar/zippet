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
import { MEMBERSHIP_SOURCES } from "./tag";

export const COLLECTION_ORIGINS = ["auto", "manual"] as const;

export type CollectionOrigin = (typeof COLLECTION_ORIGINS)[number];

export const collection = sqliteTable(
  "collection",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),

    // Whether this one built itself out of enrichment or the user made it.
    origin: text("origin", { enum: COLLECTION_ORIGINS })
      .notNull()
      .default("manual"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    // Lets the pipeline settle on an existing collection instead of making a near
    // duplicate every time it names the same topic.
    uniqueIndex("collection_user_slug_idx").on(table.userId, table.slug),
  ],
);

export const saveCollection = sqliteTable(
  "save_collection",
  {
    saveId: text("save_id")
      .notNull()
      .references(() => save.id, { onDelete: "cascade" }),
    collectionId: text("collection_id")
      .notNull()
      .references(() => collection.id, { onDelete: "cascade" }),

    source: text("source", { enum: MEMBERSHIP_SOURCES })
      .notNull()
      .default("manual"),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.saveId, table.collectionId] }),
    index("save_collection_collection_idx").on(table.collectionId),
  ],
);

export function collectionSlug(name: string) {
  return name.trim().toLowerCase();
}

export type Collection = typeof collection.$inferSelect;
export type NewCollection = typeof collection.$inferInsert;
export type SaveCollection = typeof saveCollection.$inferSelect;
