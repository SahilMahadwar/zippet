import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";

export const TOKEN_SCOPES = ["read", "write"] as const;

export type TokenScope = (typeof TOKEN_SCOPES)[number];

export const personalToken = sqliteTable(
  "personal_token",
  {
    id: text("id")
      .primaryKey()
      .$defaultFn(() => crypto.randomUUID()),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),

    name: text("name").notNull(),

    // Only the hash is kept, so a leaked database row can't be replayed as a
    // token. The plaintext exists once, in the response that created it.
    tokenHash: text("token_hash").notNull().unique(),

    prefix: text("prefix").notNull(),

    scope: text("scope", { enum: TOKEN_SCOPES }).notNull(),

    lastUsedAt: integer("last_used_at", { mode: "timestamp" }),
    expiresAt: integer("expires_at", { mode: "timestamp" }),

    revokedAt: integer("revoked_at", { mode: "timestamp" }),

    createdAt: integer("created_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    index("personal_token_user_created_at_idx").on(
      table.userId,
      table.createdAt,
    ),
  ],
);

export type PersonalToken = typeof personalToken.$inferSelect;
export type NewPersonalToken = typeof personalToken.$inferInsert;
