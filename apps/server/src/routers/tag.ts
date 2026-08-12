import { db } from "@/db";
import { save } from "@/db/schema/save";
import type { Tag } from "@/db/schema/tag";
import { saveTag, tag, tagSlug } from "@/db/schema/tag";
import { ORPCError } from "@orpc/server";
import { and, asc, count, eq, inArray, like, ne } from "drizzle-orm";
import z from "zod";
import { idChunks, rowChunks } from "../lib/chunk";
import { MAX_BULK_IDS } from "../lib/constants";
import { protectedProcedure } from "../lib/orpc";
import { ownedSaveIds } from "../lib/ownership";

export type TagListItem = Tag & { count: number };

export type TagAssignResult = {
  updated: number;
  tags: { id: string; name: string; slug: string; source: "manual" }[];
};

const saveIdsSchema = z.array(z.string()).min(1).max(MAX_BULK_IDS);

const SAVE_TAG_COLUMNS = 4;

async function findOrCreateTags(userId: string, names: string[]) {
  const bySlug = new Map<string, string>();
  for (const name of names) {
    const slug = tagSlug(name);
    if (slug) bySlug.set(slug, name.trim());
  }
  if (!bySlug.size) return [];

  await db
    .insert(tag)
    .values([...bySlug].map(([slug, name]) => ({ userId, name, slug })))
    .onConflictDoNothing({ target: [tag.userId, tag.slug] });

  const rows = await db
    .select({ id: tag.id })
    .from(tag)
    .where(and(eq(tag.userId, userId), inArray(tag.slug, [...bySlug.keys()])));

  return rows.map((row) => row.id);
}

async function ownedTags(userId: string, tagIds: string[]) {
  const owned: { id: string; name: string; slug: string }[] = [];
  for (const chunk of idChunks(tagIds)) {
    const rows = await db
      .select({ id: tag.id, name: tag.name, slug: tag.slug })
      .from(tag)
      .where(and(eq(tag.userId, userId), inArray(tag.id, chunk)));
    owned.push(...rows);
  }
  return owned;
}

export const tagRouter = {
  list: protectedProcedure
    .input(
      z.object({
        q: z.string().optional(),
        limit: z.number().int().min(1).max(200).default(200),
      }),
    )
    .handler(async ({ input, context }): Promise<{ items: TagListItem[] }> => {
      const filters = [eq(tag.userId, context.session.user.id)];
      if (input.q?.trim()) filters.push(like(tag.name, `%${input.q.trim()}%`));

      const items = await db
        .select({
          id: tag.id,
          userId: tag.userId,
          name: tag.name,
          slug: tag.slug,
          createdAt: tag.createdAt,
          count: count(save.id),
        })
        .from(tag)
        .leftJoin(saveTag, eq(saveTag.tagId, tag.id))

        .leftJoin(
          save,
          and(eq(save.id, saveTag.saveId), ne(save.status, "archived")),
        )
        .where(and(...filters))
        .groupBy(tag.id)
        .orderBy(asc(tag.name))
        .limit(input.limit);

      return { items };
    }),

  create: protectedProcedure
    .input(z.object({ name: z.string().trim().min(1).max(64) }))
    .handler(async ({ input, context }): Promise<Tag> => {
      const userId = context.session.user.id;
      const slug = tagSlug(input.name);

      await db
        .insert(tag)
        .values({ userId, name: input.name, slug })
        .onConflictDoNothing({ target: [tag.userId, tag.slug] });

      const [row] = await db
        .select()
        .from(tag)
        .where(and(eq(tag.userId, userId), eq(tag.slug, slug)))
        .limit(1);

      if (!row) throw new ORPCError("INTERNAL_SERVER_ERROR");
      return row;
    }),

  rename: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(64),
      }),
    )
    .handler(async ({ input, context }): Promise<Tag> => {
      const userId = context.session.user.id;
      const slug = tagSlug(input.name);

      const [clash] = await db
        .select({ id: tag.id })
        .from(tag)
        .where(
          and(eq(tag.userId, userId), eq(tag.slug, slug), ne(tag.id, input.id)),
        )
        .limit(1);

      if (clash) throw new ORPCError("CONFLICT");

      const [renamed] = await db
        .update(tag)
        .set({ name: input.name, slug })
        .where(and(eq(tag.id, input.id), eq(tag.userId, userId)))
        .returning();

      if (!renamed) throw new ORPCError("NOT_FOUND");
      return renamed;
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<{ id: string }> => {
      const [deleted] = await db
        .delete(tag)
        .where(
          and(eq(tag.id, input.id), eq(tag.userId, context.session.user.id)),
        )
        .returning({ id: tag.id });

      if (!deleted) throw new ORPCError("NOT_FOUND");
      return { id: deleted.id };
    }),

  assign: protectedProcedure
    .input(
      z
        .object({
          saveIds: saveIdsSchema,
          tagIds: z.array(z.string()).optional(),
          names: z.array(z.string().trim().min(1).max(64)).optional(),
        })

        .refine((value) => value.tagIds?.length || value.names?.length, {
          message: "Give at least one of tagIds or names",
        }),
    )
    .handler(async ({ input, context }): Promise<TagAssignResult> => {
      const userId = context.session.user.id;

      const created = input.names?.length
        ? await findOrCreateTags(userId, input.names)
        : [];
      const requested = [...new Set([...(input.tagIds ?? []), ...created])];

      const applied = await ownedTags(userId, requested);
      const tagIds = applied.map((row) => row.id);
      if (!tagIds.length) return { updated: 0, tags: [] };

      const saveIds = await ownedSaveIds(userId, input.saveIds);
      if (!saveIds.length) return { updated: 0, tags: [] };

      const memberships = saveIds.flatMap((saveId) =>
        tagIds.map((tagId) => ({ saveId, tagId, source: "manual" as const })),
      );

      for (const chunk of rowChunks(memberships, SAVE_TAG_COLUMNS)) {
        await db.insert(saveTag).values(chunk).onConflictDoNothing();
      }

      return {
        updated: saveIds.length,
        tags: applied.map((row) => ({ ...row, source: "manual" as const })),
      };
    }),

  unassign: protectedProcedure
    .input(
      z.object({
        saveIds: saveIdsSchema,
        tagIds: z.array(z.string()).min(1),
      }),
    )
    .handler(async ({ input, context }): Promise<{ updated: number }> => {
      const saveIds = await ownedSaveIds(
        context.session.user.id,
        input.saveIds,
      );
      if (!saveIds.length) return { updated: 0 };

      for (const tagId of input.tagIds) {
        for (const chunk of idChunks(saveIds)) {
          await db
            .delete(saveTag)
            .where(
              and(eq(saveTag.tagId, tagId), inArray(saveTag.saveId, chunk)),
            );
        }
      }

      return { updated: saveIds.length };
    }),
};
