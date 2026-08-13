import { db } from "@/db";
import { collection, saveCollection } from "@/db/schema/collection";
import type { Save } from "@/db/schema/save";
import {
  SAVE_STATUSES,
  SOURCE_TYPES,
  save,
  sourceDataSchema,
} from "@/db/schema/save";
import type { ContentSource } from "@/db/schema/save-content";
import { saveContent } from "@/db/schema/save-content";
import type { MembershipSource } from "@/db/schema/tag";
import { saveTag, tag } from "@/db/schema/tag";
import { ORPCError } from "@orpc/server";
import { env } from "cloudflare:workers";
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNull,
  lt,
  lte,
  ne,
  or,
  sql,
} from "drizzle-orm";
import type { SQLiteColumn } from "drizzle-orm/sqlite-core";
import z from "zod";
import { canonicalizeUrl } from "../lib/canonical-url";
import { idChunks } from "../lib/chunk";
import { MAX_BULK_IDS } from "../lib/constants";
import { embedQuery, forgetSaves } from "../lib/embedding";
import { enrichOne } from "../lib/enrichment";
import { protectedProcedure } from "../lib/orpc";
import { ownsFolder } from "../lib/ownership";
import { readableFor } from "../lib/reader";

const MAX_PAGE_SIZE = 100;
const MAX_FILTER_IDS = 50;
const RECENT_WINDOW_DAYS = 7;
const MAX_SEARCH_RESULTS = 50;

const VECTOR_TOP_K = 50;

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

const filterSchema = z.object({
  status: z.enum(SAVE_STATUSES).optional(),
  includeArchived: z.boolean().default(false),
  sourceTypes: z.array(z.enum(SOURCE_TYPES)).optional(),
  favoritesOnly: z.boolean().optional(),
  savedWithinDays: z.number().int().positive().optional(),
  savedAfter: z.number().int().optional(),
  savedBefore: z.number().int().optional(),

  tagIds: z.array(z.string()).max(MAX_FILTER_IDS).optional(),

  tagMode: z.enum(["any", "all"]).default("any"),
  collectionId: z.string().optional(),
  collectionIds: z.array(z.string()).max(MAX_FILTER_IDS).optional(),
  folderId: z.string().nullable().optional(),
  neverOpened: z.boolean().optional(),
});

type SaveFilter = z.infer<typeof filterSchema>;

function buildFilters(userId: string, input: SaveFilter) {
  const filters = [eq(save.userId, userId)];

  if (input.status) filters.push(eq(save.status, input.status));
  else if (!input.includeArchived) filters.push(ne(save.status, "archived"));

  if (input.favoritesOnly) filters.push(eq(save.isFavorite, true));
  if (input.neverOpened) filters.push(isNull(save.lastOpenedAt));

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
  if (input.savedAfter !== undefined) {
    filters.push(gte(save.savedAt, new Date(input.savedAfter)));
  }
  if (input.savedBefore !== undefined) {
    filters.push(lte(save.savedAt, new Date(input.savedBefore)));
  }

  if (input.tagIds?.length) {
    const tagIds = input.tagIds;
    const matching = db
      .select({ saveId: saveTag.saveId })
      .from(saveTag)
      .where(inArray(saveTag.tagId, tagIds));

    filters.push(
      inArray(
        save.id,
        input.tagMode === "all"
          ? matching
              .groupBy(saveTag.saveId)
              .having(eq(countDistinct(saveTag.tagId), tagIds.length))
          : matching,
      ),
    );
  }

  const collectionIds = [
    ...(input.collectionId ? [input.collectionId] : []),
    ...(input.collectionIds ?? []),
  ];
  if (collectionIds.length) {
    filters.push(
      inArray(
        save.id,
        db
          .select({ saveId: saveCollection.saveId })
          .from(saveCollection)
          .where(inArray(saveCollection.collectionId, collectionIds)),
      ),
    );
  }

  if (input.folderId !== undefined) {
    filters.push(
      input.folderId === null
        ? isNull(save.folderId)
        : eq(save.folderId, input.folderId),
    );
  }

  return filters;
}

function keywordFilter(q: string | undefined) {
  const trimmed = q?.trim();
  if (!trimmed) return null;

  const term = `%${trimmed.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
  // The doubled backslash is one character by the time SQLite sees it; a single
  // one would escape the closing quote and leave an empty ESCAPE expression,
  // which SQLite rejects outright.
  const matches = (column: SQLiteColumn) =>
    sql`${column} like ${term} escape '\\'`;

  return or(
    matches(save.title),
    matches(save.author),
    matches(save.previewText),
    matches(save.summary),
  )!;
}

async function searchVectors(userId: string, q: string, input: SaveFilter) {
  const vector = await embedQuery(q);

  const filter: VectorizeVectorMetadataFilter = {};
  if (input.status) filter.status = input.status;
  else if (!input.includeArchived) filter.status = { $ne: "archived" };
  if (input.sourceTypes?.length) filter.sourceType = { $in: input.sourceTypes };

  const { matches } = await env.VECTORIZE.query(vector, {
    namespace: userId,
    topK: VECTOR_TOP_K,
    filter: Object.keys(filter).length ? filter : undefined,
  });

  return matches;
}

function rank(
  rows: Save[],
  scores: Map<string, number>,
  q: string,
  sort: "relevance" | "newest" | "oldest",
) {
  if (sort === "newest" || sort === "oldest") {
    const direction = sort === "newest" ? -1 : 1;
    rows.sort(
      (a, b) => direction * (a.savedAt.getTime() - b.savedAt.getTime()),
    );
    return;
  }

  const needle = q.trim().toLowerCase();
  const titleMatch = (row: Save) => {
    const title = row.title.toLowerCase();
    if (title === needle) return 2;
    return title.includes(needle) ? 1 : 0;
  };

  rows.sort((a, b) => {
    const lexical = titleMatch(b) - titleMatch(a);
    if (lexical !== 0) return lexical;
    return (scores.get(b.id) ?? 0) - (scores.get(a.id) ?? 0);
  });
}

export type SaveListItem = Save & {
  tags: { id: string; name: string; slug: string; source: MembershipSource }[];
  collections: { id: string; name: string; slug: string }[];
};

type SaveSearchPage = { items: SaveListItem[]; total: number };

export type SaveContentResult = {
  text: string | null;
  source: ContentSource | null;
};

type SaveListPage = {
  items: SaveListItem[];
  total: number;
  nextCursor: string | null;
};

async function membershipsFor(saveIds: string[]) {
  const tags = new Map<string, SaveListItem["tags"]>();
  const collections = new Map<string, SaveListItem["collections"]>();
  if (!saveIds.length) return { tags, collections };

  for (const chunk of idChunks(saveIds)) {
    const [tagRows, collectionRows] = await Promise.all([
      db
        .select({
          saveId: saveTag.saveId,
          id: tag.id,
          name: tag.name,
          slug: tag.slug,
          source: saveTag.source,
        })
        .from(saveTag)
        .innerJoin(tag, eq(tag.id, saveTag.tagId))
        .where(inArray(saveTag.saveId, chunk))
        .orderBy(asc(tag.name)),
      db
        .select({
          saveId: saveCollection.saveId,
          id: collection.id,
          name: collection.name,
          slug: collection.slug,
        })
        .from(saveCollection)
        .innerJoin(collection, eq(collection.id, saveCollection.collectionId))
        .where(inArray(saveCollection.saveId, chunk))
        .orderBy(asc(collection.name)),
    ]);

    for (const { saveId, ...row } of tagRows) {
      const list = tags.get(saveId);
      if (list) list.push(row);
      else tags.set(saveId, [row]);
    }
    for (const { saveId, ...row } of collectionRows) {
      const list = collections.get(saveId);
      if (list) list.push(row);
      else collections.set(saveId, [row]);
    }
  }

  return { tags, collections };
}

async function withMemberships(rows: Save[]): Promise<SaveListItem[]> {
  const memberships = await membershipsFor(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    tags: memberships.tags.get(row.id) ?? [],
    collections: memberships.collections.get(row.id) ?? [],
  }));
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
        canonicalHint: z.string().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const userId = context.session.user.id;
      const canonicalUrl = canonicalizeUrl(input.url, {
        sourceType: input.sourceType,
        canonicalHint: input.canonicalHint,
      });

      const values = {
        userId,
        sourceType: input.sourceType,
        url: input.url,
        canonicalUrl,
        title: input.title,
        author: input.author,
        previewText: input.previewText,
        previewImageUrl: input.previewImageUrl,
        sourceData: input.sourceData,
      };

      const [created] = await db
        .insert(save)
        .values(values)
        .onConflictDoNothing({ target: [save.userId, save.canonicalUrl] })
        .returning();

      if (created) {
        context.waitUntil(enrichOne(created.id));
        return { save: created, alreadySaved: false };
      }

      // Return the existing row, so re-saving a URL keeps the user's edits.
      const [existing] = await db
        .select()
        .from(save)
        .where(
          and(eq(save.userId, userId), eq(save.canonicalUrl, canonicalUrl)),
        )
        .limit(1);

      if (existing) {
        return { save: existing, alreadySaved: true };
      }

      const [reinserted] = await db.insert(save).values(values).returning();

      if (!reinserted) throw new ORPCError("INTERNAL_SERVER_ERROR");
      context.waitUntil(enrichOne(reinserted.id));
      return { save: reinserted, alreadySaved: false };
    }),

  regenerate: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      const [reset] = await db
        .update(save)
        .set({
          enrichmentStatus: "pending",
          enrichmentAttempts: 0,
          enrichmentError: null,
          updatedAt: new Date(),
        })
        .where(
          and(eq(save.id, input.id), eq(save.userId, context.session.user.id)),
        )
        .returning();

      if (!reset) throw new ORPCError("NOT_FOUND");

      context.waitUntil(enrichOne(reset.id, { immediate: true }));
      return { id: reset.id, enrichmentStatus: reset.enrichmentStatus };
    }),

  get: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<SaveListItem> => {
      const [row] = await db
        .select()
        .from(save)
        .where(
          and(eq(save.id, input.id), eq(save.userId, context.session.user.id)),
        )
        .limit(1);

      if (!row) throw new ORPCError("NOT_FOUND");

      const [item] = await withMemberships([row]);
      return item!;
    }),

  content: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<SaveContentResult> => {
      const [row] = await db
        .select()
        .from(save)
        .where(
          and(eq(save.id, input.id), eq(save.userId, context.session.user.id)),
        )
        .limit(1);

      if (!row) throw new ORPCError("NOT_FOUND");

      const [cached] = await db
        .select()
        .from(saveContent)
        .where(eq(saveContent.saveId, row.id))
        .limit(1);

      if (cached) return { text: cached.text, source: cached.source };

      let text: string | null = null;
      try {
        text = await readableFor(row);
      } catch (error) {
        // A login wall or a dead link is a normal outcome here, not a fault:
        // the reader falls back to the summary and preview it already has.
        console.error("[reader]", row.id, error);
      }

      if (!text?.trim()) return { text: null, source: null };

      await db
        .insert(saveContent)
        .values({ saveId: row.id, text, source: "extracted" })
        .onConflictDoNothing({ target: saveContent.saveId });

      return { text, source: "extracted" as const };
    }),

  markOpened: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      const openedAt = new Date();

      const [opened] = await db
        .update(save)
        .set({ lastOpenedAt: openedAt })
        .where(
          and(eq(save.id, input.id), eq(save.userId, context.session.user.id)),
        )
        .returning({ id: save.id });

      if (!opened) throw new ORPCError("NOT_FOUND");
      return { id: opened.id, lastOpenedAt: openedAt };
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        status: z.enum(SAVE_STATUSES).optional(),
        isFavorite: z.boolean().optional(),
      }),
    )
    .handler(async ({ input, context }) => {
      const [updated] = await db
        .update(save)
        .set({
          ...(input.status ? { status: input.status } : {}),
          ...(input.isFavorite === undefined
            ? {}
            : { isFavorite: input.isFavorite }),
          updatedAt: new Date(),
        })
        .where(
          and(eq(save.id, input.id), eq(save.userId, context.session.user.id)),
        )
        .returning();

      if (!updated) throw new ORPCError("NOT_FOUND");
      return updated;
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }) => {
      const [deleted] = await db
        .delete(save)
        .where(
          and(eq(save.id, input.id), eq(save.userId, context.session.user.id)),
        )
        .returning({ id: save.id });

      if (!deleted) throw new ORPCError("NOT_FOUND");

      context.waitUntil(
        forgetSaves([deleted.id]).catch((error) =>
          console.error("[embedding]", "forget", deleted.id, error),
        ),
      );

      return { id: deleted.id };
    }),

  bulkUpdate: protectedProcedure
    .input(
      z.object({
        ids: z.array(z.string()).min(1).max(MAX_BULK_IDS),
        status: z.enum(SAVE_STATUSES).optional(),
        isFavorite: z.boolean().optional(),
        folderId: z.string().nullable().optional(),
      }),
    )
    .handler(async ({ input, context }): Promise<{ updated: number }> => {
      const userId = context.session.user.id;

      if (input.folderId && !(await ownsFolder(userId, input.folderId))) {
        throw new ORPCError("NOT_FOUND");
      }

      const changes = {
        ...(input.status ? { status: input.status } : {}),
        ...(input.isFavorite === undefined
          ? {}
          : { isFavorite: input.isFavorite }),
        ...(input.folderId === undefined ? {} : { folderId: input.folderId }),
      };

      if (!Object.keys(changes).length) return { updated: 0 };

      let updated = 0;
      for (const chunk of idChunks(input.ids)) {
        const rows = await db
          .update(save)
          .set({ ...changes, updatedAt: new Date() })
          .where(and(eq(save.userId, userId), inArray(save.id, chunk)))
          .returning({ id: save.id });

        updated += rows.length;
      }

      return { updated };
    }),

  bulkRemove: protectedProcedure
    .input(z.object({ ids: z.array(z.string()).min(1).max(MAX_BULK_IDS) }))
    .handler(async ({ input, context }): Promise<{ deleted: number }> => {
      const userId = context.session.user.id;

      let deleted = 0;
      const removed: string[] = [];
      for (const chunk of idChunks(input.ids)) {
        const rows = await db
          .delete(save)
          .where(and(eq(save.userId, userId), inArray(save.id, chunk)))
          .returning({ id: save.id });

        deleted += rows.length;
        removed.push(...rows.map((row) => row.id));
      }

      context.waitUntil(
        forgetSaves(removed).catch((error) =>
          console.error("[embedding]", "forget", error),
        ),
      );

      return { deleted };
    }),

  list: protectedProcedure
    .input(
      filterSchema.extend({
        limit: z.number().int().min(1).max(MAX_PAGE_SIZE).default(50),
        cursor: z.string().optional(),
        q: z.string().optional(),
        sort: z.enum(["newest", "oldest"]).default("newest"),
      }),
    )
    .handler(async ({ input, context }): Promise<SaveListPage> => {
      const userId = context.session.user.id;
      const filters = buildFilters(userId, input);

      const keyword = keywordFilter(input.q);
      if (keyword) filters.push(keyword);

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
      const page = hasMore ? rows.slice(0, input.limit) : rows;

      const [totals, items] = await Promise.all([
        db.select({ total: count() }).from(save).where(where),
        withMemberships(page),
      ]);

      return {
        items,
        total: totals[0]?.total ?? 0,
        nextCursor: hasMore ? encodeCursor(items[items.length - 1]!) : null,
      };
    }),

  search: protectedProcedure
    .input(
      filterSchema.extend({
        q: z.string().min(1),
        limit: z.number().int().min(1).max(MAX_SEARCH_RESULTS).default(20),
        sort: z.enum(["relevance", "newest", "oldest"]).default("relevance"),
      }),
    )
    .handler(async ({ input, context }): Promise<SaveSearchPage> => {
      const userId = context.session.user.id;

      const matches = await searchVectors(userId, input.q, input);
      if (!matches.length) return { items: [], total: 0 };

      const scores = new Map(matches.map((match) => [match.id, match.score]));
      const filters = buildFilters(userId, input);

      const rows: Save[] = [];
      for (const chunk of idChunks([...scores.keys()])) {
        rows.push(
          ...(await db
            .select()
            .from(save)
            .where(and(...filters, inArray(save.id, chunk)))),
        );
      }

      rank(rows, scores, input.q, input.sort);

      const page = rows.slice(0, input.limit);
      return { items: await withMemberships(page), total: rows.length };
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
        .where(
          and(
            eq(save.userId, userId),
            ne(save.status, "archived"),
            gte(save.savedAt, since),
          ),
        ),
    ]);

    const counts = {
      all: 0,
      library: 0,
      inbox: 0,
      toRead: 0,
      archived: 0,
      favorites: 0,
      recent: recent?.n ?? 0,
    };

    for (const row of rows) {
      counts.all += row.n;
      if (row.status === "archived") {
        counts.archived += row.n;
        continue;
      }
      counts.library += row.n;
      if (row.isFavorite) counts.favorites += row.n;
      if (row.status === "inbox") counts.inbox += row.n;
      if (row.status === "to_read") counts.toRead += row.n;
    }

    return counts;
  }),
};
