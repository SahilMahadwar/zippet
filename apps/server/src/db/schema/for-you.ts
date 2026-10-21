import { index, integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { user } from "./auth";
import { save } from "./save";

export const forYouDismissal = sqliteTable(
  "for_you_dismissal",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    saveId: text("save_id")
      .notNull()
      .references(() => save.id, { onDelete: "cascade" }),

    // A dismissal is "not now", not "never" — the whole point of resurfacing is
    // that a forgotten save comes back. Keeping the timestamp lets the
    // suppression window move without a migration.
    dismissedAt: integer("dismissed_at", { mode: "timestamp" })
      .notNull()
      .$defaultFn(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.saveId] }),
    index("for_you_dismissal_user_dismissed_at_idx").on(
      table.userId,
      table.dismissedAt,
    ),
  ],
);

export type ForYouDismissal = typeof forYouDismissal.$inferSelect;
