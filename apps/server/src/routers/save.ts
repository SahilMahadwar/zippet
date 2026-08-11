import { db } from "@/db";
import {
  SAVE_STATUSES,
  SOURCE_TYPES,
  save,
  sourceDataSchema,
} from "@/db/schema/save";
import { and, asc, count, desc, eq, gt, gte, like, lt, or } from "drizzle-orm";
import z from "zod";
import { protectedProcedure } from "../lib/orpc";

const MAX_PAGE_SIZE = 100;
const RECENT_WINDOW_DAYS = 7;

// Rows can share a savedAt, so the cursor carries id as a tiebreaker.
const cursorSchema = z.object({
  savedAt: z.number().int(),
  id: z.string(),
});

function encodeCursor(row: { savedAt: Date; id: string }) {
  return btoa(JSON.stringify({ savedAt: row.savedAt.getTime(), id: row.id }));
}

function decodeCursor(cursor: string) {
  try {
    return cursorSchema.parse(JSON.parse(atob(cursor)));
  } catch {
    return null;
  }
}

export const saveRouter = {
  create: protectedProcedure
    .input(
      z.object({
        url: z.url(),
        sourceType: z.enum(SOURCE_TYPES),
        title: z.string().min(1),
        author: z.string().optional(),
        previewText: z.string().optional(),
        previewImageUrl: z.string().optional(),
        sourceData: sourceDataSchema.optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const userId = context.session.user.id;

      // Saving must never wait on AI — enrichment picks this up out of band.
      const [created] = await db
        .insert(save)
        .values({
          userId,
          sourceType: input.sourceType,
          url: input.url,
          canonicalUrl: input.url,
          title: input.title,
          author: input.author,
          previewText: input.previewText,
          previewImageUrl: input.previewImageUrl,
          sourceData: input.sourceData,
        })
        .onConflictDoNothing({
          target: [save.userId, save.canonicalUrl],
        })
        .returning();

      if (created) {
        return { save: created, alreadySaved: false };
      }

      // Return the existing row, so re-saving a URL keeps the user's edits.
      const [existing] = await db
        .select()
        .from(save)
        .where(and(eq(save.userId, userId), eq(save.canonicalUrl, input.url)))
        .limit(1);

      return { save: existing, alreadySaved: true };
    }),

  list: protectedProcedure
    .input(
      z.object({
        limit: z.number().int().min(1).max(MAX_PAGE_SIZE).default(50),
        cursor: z.string().optional(),
        status: z.enum(SAVE_STATUSES).optional(),
        sourceTypes: z.array(z.enum(SOURCE_TYPES)).optional(),
        favoritesOnly: z.boolean().optional(),
        savedWithinDays: z.number().int().positive().optional(),
        q: z.string().optional(),
        sort: z.enum(["newest", "oldest"]).default("newest"),
      }),
    )
    .handler(async ({ input, context }) => {
      const userId = context.session.user.id;
      const filters = [eq(save.userId, userId)];

      if (input.status) filters.push(eq(save.status, input.status));
      if (input.favoritesOnly) filters.push(eq(save.isFavorite, true));
      if (input.sourceTypes?.length) {
        filters.push(
          or(...input.sourceTypes.map((type) => eq(save.sourceType, type)))!,
        );
      }
      if (input.savedWithinDays) {
        const since = new Date(
          Date.now() - input.savedWithinDays * 24 * 60 * 60 * 1000,
        );
        filters.push(gte(save.savedAt, since));
      }
      if (input.q?.trim()) {
        const term = `%${input.q.trim()}%`;
        filters.push(
          or(
            like(save.title, term),
            like(save.author, term),
            like(save.previewText, term),
            like(save.summary, term),
          )!,
        );
      }

      const where = and(...filters);
      const newestFirst = input.sort === "newest";

      const pageFilters = [where];
      const cursor = input.cursor ? decodeCursor(input.cursor) : null;
      if (cursor) {
        const at = new Date(cursor.savedAt);
        // Row-value comparison expanded by hand; Drizzle has no sqlite form.
        pageFilters.push(
          newestFirst
            ? or(
                lt(save.savedAt, at),
                and(eq(save.savedAt, at), lt(save.id, cursor.id)),
              )!
            : or(
                gt(save.savedAt, at),
                and(eq(save.savedAt, at), gt(save.id, cursor.id)),
              )!,
        );
      }

      const rows = await db
        .select()
        .from(save)
        .where(and(...pageFilters))
        .orderBy(
          newestFirst ? desc(save.savedAt) : asc(save.savedAt),
          newestFirst ? desc(save.id) : asc(save.id),
        )
        .limit(input.limit + 1);

      const hasMore = rows.length > input.limit;
      const items = hasMore ? rows.slice(0, input.limit) : rows;

      const [totals] = await db
        .select({ total: count() })
        .from(save)
        .where(where);

      return {
        items,
        total: totals?.total ?? 0,
        nextCursor: hasMore ? encodeCursor(items[items.length - 1]!) : null,
      };
    }),

  counts: protectedProcedure.handler(async ({ context }) => {
    const userId = context.session.user.id;
    const since = new Date(
      Date.now() - RECENT_WINDOW_DAYS * 24 * 60 * 60 * 1000,
    );

    const [rows, [recent]] = await Promise.all([
      db
        .select({
          status: save.status,
          isFavorite: save.isFavorite,
          n: count(),
        })
        .from(save)
        .where(eq(save.userId, userId))
        .groupBy(save.status, save.isFavorite),
      db
        .select({ n: count() })
        .from(save)
        .where(and(eq(save.userId, userId), gte(save.savedAt, since))),
    ]);

    const counts = {
      all: 0,
      inbox: 0,
      toRead: 0,
      archived: 0,
      favorites: 0,
      recent: recent?.n ?? 0,
    };

    for (const row of rows) {
      counts.all += row.n;
      if (row.isFavorite) counts.favorites += row.n;
      if (row.status === "inbox") counts.inbox += row.n;
      if (row.status === "to_read") counts.toRead += row.n;
      if (row.status === "archived") counts.archived += row.n;
    }

    return counts;
  }),
};
