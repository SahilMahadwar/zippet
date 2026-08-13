import {
  index,
  integer,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import z from "zod";
import { user } from "./auth";
import { folder } from "./folder";

export const SOURCE_TYPES = [
  "linkedin",
  "x",
  "youtube",
  "reddit",
  "github",
  "article",
] as const;

export const SAVE_STATUSES = ["inbox", "to_read", "archived"] as const;

export const ENRICHMENT_STATUSES = [
  "pending",
  "processing",
  "ready",
  "failed",
] as const;

// Every field is optional so a page whose extraction partly fails still saves.
// Making one required turns a scraper breaking into a capture failure.
export const sourceDataSchema = z.discriminatedUnion("sourceType", [
  z.object({
    sourceType: z.literal("linkedin"),
    postText: z.string().optional(),
    reactions: z.number().int().optional(),
    comments: z.number().int().optional(),
    reposts: z.number().int().optional(),
  }),
  z.object({
    sourceType: z.literal("x"),
    threadText: z.string().optional(),
    handle: z.string().optional(),
  }),
  z.object({
    sourceType: z.literal("youtube"),
    channel: z.string().optional(),
    durationSeconds: z.number().int().optional(),
    thumbnailUrl: z.string().optional(),
  }),
  z.object({
    sourceType: z.literal("reddit"),
    subreddit: z.string().optional(),
    body: z.string().optional(),
  }),
  z.object({
    sourceType: z.literal("github"),
    repo: z.string().optional(),
    description: z.string().optional(),
    language: z.string().optional(),
    stars: z.number().int().optional(),
  }),
  z.object({
    sourceType: z.literal("article"),
    publication: z.string().optional(),
    readingTimeMinutes: z.number().int().optional(),
    heroImageUrl: z.string().optional(),
  }),
]);

export type SourceType = (typeof SOURCE_TYPES)[number];
export type SaveStatus = (typeof SAVE_STATUSES)[number];
export type EnrichmentStatus = (typeof ENRICHMENT_STATUSES)[number];
export type SourceData = z.infer<typeof sourceDataSchema>;

export const save = sqliteTable(
  "save",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    sourceType: text("source_type", { enum: SOURCE_TYPES }).notNull(),
    url: text("url").notNull(),
    // Normalized on the way in, so every capture path collapses to the same row.
    canonicalUrl: text("canonical_url").notNull(),

    title: text("title").notNull(),
    author: text("author"),
    previewText: text("preview_text"),
    previewImageUrl: text("preview_image_url"),
    sourceData: text("source_data", { mode: "json" }).$type<SourceData>(),

    summary: text("summary"),
    enrichmentStatus: text("enrichment_status", { enum: ENRICHMENT_STATUSES })
      .notNull()
      .default("pending"),
    enrichmentAttempts: integer("enrichment_attempts").notNull().default(0),
    enrichmentError: text("enrichment_error"),
    enrichedAt: integer("enriched_at", { mode: "timestamp" }),

    status: text("status", { enum: SAVE_STATUSES }).notNull().default("inbox"),
    isFavorite: integer("is_favorite", { mode: "boolean" })
      .notNull()
      .default(false),
    folderId: text("folder_id").references(() => folder.id, {
      onDelete: "set null",
    }),

    embeddedAt: integer("embedded_at", { mode: "timestamp" }),

    lastOpenedAt: integer("last_opened_at", { mode: "timestamp" }),

    savedAt: integer("saved_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
    updatedAt: integer("updated_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    uniqueIndex("save_user_canonical_url_idx").on(
      table.userId,
      table.canonicalUrl,
    ),
    index("save_user_saved_at_idx").on(table.userId, table.savedAt),
    index("save_user_status_saved_at_idx").on(
      table.userId,
      table.status,
      table.savedAt,
    ),
    index("save_user_folder_idx").on(table.userId, table.folderId),
    // Not user-scoped like the others: the enrichment pipeline drains globally.
    index("save_enrichment_status_idx").on(
      table.enrichmentStatus,
      table.savedAt,
    ),
    // Drains globally for the same reason, and on the same two columns the
    // backlog is defined by.
    index("save_embedded_at_idx").on(table.embeddedAt, table.enrichmentStatus),
  ],
);

export type Save = typeof save.$inferSelect;
export type NewSave = typeof save.$inferInsert;
