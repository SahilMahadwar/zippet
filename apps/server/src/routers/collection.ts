import { db } from "@/db";
import type { Collection } from "@/db/schema/collection";
import {
  collection,
  collectionSlug,
  saveCollection,
} from "@/db/schema/collection";
import { save } from "@/db/schema/save";
import { ORPCError } from "@orpc/server";
import { and, asc, count, eq, inArray, like, ne, sql } from "drizzle-orm";
import z from "zod";
import { idChunks, rowChunks } from "../lib/chunk";
import { MAX_BULK_IDS } from "../lib/constants";
import { protectedProcedure } from "../lib/orpc";
import { ownedSaveIds } from "../lib/ownership";

export type CollectionListItem = Collection & { count: number };

const saveIdsSchema = z.array(z.string()).min(1).max(MAX_BULK_IDS);

const SAVE_COLLECTION_COLUMNS = 4;

async function ownedCollectionIds(userId: string, collectionIds: string[]) {
  const owned: string[] = [];
  for (const chunk of idChunks(collectionIds)) {
    const rows = await db
      .select({ id: collection.id })
      .from(collection)
      .where(and(eq(collection.userId, userId), inArray(collection.id, chunk)));
    for (const row of rows) owned.push(row.id);
  }
  return owned;
}

export const collectionRouter = {
  list: protectedProcedure
    .input(
      z.object({
        q: z.string().optional(),
        limit: z.number().int().min(1).max(200).default(200),
      }),
    )
    .handler(
      async ({ input, context }): Promise<{ items: CollectionListItem[] }> => {
        const filters = [eq(collection.userId, context.session.user.id)];
        if (input.q?.trim()) {
          filters.push(like(collection.name, `%${input.q.trim()}%`));
        }

        const items = await db
          .select({
            id: collection.id,
            userId: collection.userId,
            name: collection.name,
            slug: collection.slug,
            description: collection.description,
            origin: collection.origin,
            createdAt: collection.createdAt,
            updatedAt: collection.updatedAt,
            count: count(save.id),
          })
          .from(collection)
          .leftJoin(
            saveCollection,
            eq(saveCollection.collectionId, collection.id),
          )

          .leftJoin(
            save,
            and(
              eq(save.id, saveCollection.saveId),
              ne(save.status, "archived"),
            ),
          )
          .where(and(...filters))
          .groupBy(collection.id)
          .orderBy(asc(collection.name))
          .limit(input.limit);

        return { items };
      },
    ),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        description: z.string().trim().max(500).optional(),
      }),
    )
    .handler(async ({ input, context }): Promise<Collection> => {
      const userId = context.session.user.id;
      const slug = collectionSlug(input.name);

      await db
        .insert(collection)
        .values({
          userId,
          name: input.name,
          slug,
          description: input.description,
        })
        .onConflictDoNothing({ target: [collection.userId, collection.slug] });

      const [row] = await db
        .select()
        .from(collection)
        .where(and(eq(collection.userId, userId), eq(collection.slug, slug)))
        .limit(1);

      if (!row) throw new ORPCError("INTERNAL_SERVER_ERROR");
      return row;
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(80).optional(),
        description: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .handler(async ({ input, context }): Promise<Collection> => {
      const userId = context.session.user.id;
      const slug = input.name ? collectionSlug(input.name) : null;

      if (slug) {
        const [clash] = await db
          .select({ id: collection.id })
          .from(collection)
          .where(
            and(
              eq(collection.userId, userId),
              eq(collection.slug, slug),
              ne(collection.id, input.id),
            ),
          )
          .limit(1);

        if (clash) throw new ORPCError("CONFLICT");
      }

      const [updated] = await db
        .update(collection)
        .set({
          ...(input.name && slug ? { name: input.name, slug } : {}),
          ...(input.description === undefined
            ? {}
            : { description: input.description }),
          updatedAt: new Date(),
        })
        .where(and(eq(collection.id, input.id), eq(collection.userId, userId)))
        .returning();

      if (!updated) throw new ORPCError("NOT_FOUND");
      return updated;
    }),

  // Moves every membership onto the target and drops the emptied collections.
  // Saves already in the target stay put rather than doubling up, which is why
  // this can't be a plain UPDATE of the join table.
  merge: protectedProcedure
    .input(
      z.object({
        sourceIds: z.array(z.string()).min(1).max(50),
        targetId: z.string(),
      }),
    )
    .handler(
      async ({ input, context }): Promise<{ id: string; moved: number }> => {
        const userId = context.session.user.id;

        const sourceIds = (
          await ownedCollectionIds(userId, input.sourceIds)
        ).filter((id) => id !== input.targetId);

        const [target] = await db
          .select({ id: collection.id })
          .from(collection)
          .where(
            and(
              eq(collection.id, input.targetId),
              eq(collection.userId, userId),
            ),
          )
          .limit(1);

        if (!target) throw new ORPCError("NOT_FOUND");
        if (!sourceIds.length) return { id: target.id, moved: 0 };

        const moved = await db
          .insert(saveCollection)
          .select(
            db
              .select({
                saveId: saveCollection.saveId,
                collectionId: sql<string>`${target.id}`.as("collection_id"),
                source: saveCollection.source,
                createdAt: saveCollection.createdAt,
              })
              .from(saveCollection)
              .where(inArray(saveCollection.collectionId, sourceIds)),
          )
          .onConflictDoNothing()
          .returning({ saveId: saveCollection.saveId });

        await db
          .delete(collection)
          .where(
            and(
              eq(collection.userId, userId),
              inArray(collection.id, sourceIds),
            ),
          );

        return { id: target.id, moved: moved.length };
      },
    ),

  // Deletes the collection only. The saves inside it are left alone.
  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<{ id: string }> => {
      const [deleted] = await db
        .delete(collection)
        .where(
          and(
            eq(collection.id, input.id),
            eq(collection.userId, context.session.user.id),
          ),
        )
        .returning({ id: collection.id });

      if (!deleted) throw new ORPCError("NOT_FOUND");
      return { id: deleted.id };
    }),

  assign: protectedProcedure
    .input(
      z.object({
        saveIds: saveIdsSchema,
        collectionIds: z.array(z.string()).min(1),
      }),
    )
    .handler(async ({ input, context }): Promise<{ updated: number }> => {
      const userId = context.session.user.id;

      const collectionIds = await ownedCollectionIds(
        userId,
        input.collectionIds,
      );
      if (!collectionIds.length) return { updated: 0 };

      const saveIds = await ownedSaveIds(userId, input.saveIds);
      if (!saveIds.length) return { updated: 0 };

      const memberships = saveIds.flatMap((saveId) =>
        collectionIds.map((collectionId) => ({
          saveId,
          collectionId,
          source: "manual" as const,
        })),
      );

      for (const chunk of rowChunks(memberships, SAVE_COLLECTION_COLUMNS)) {
        await db.insert(saveCollection).values(chunk).onConflictDoNothing();
      }

      return { updated: saveIds.length };
    }),

  unassign: protectedProcedure
    .input(
      z.object({
        saveIds: saveIdsSchema,
        collectionIds: z.array(z.string()).min(1),
      }),
    )
    .handler(async ({ input, context }): Promise<{ updated: number }> => {
      const saveIds = await ownedSaveIds(
        context.session.user.id,
        input.saveIds,
      );
      if (!saveIds.length) return { updated: 0 };

      for (const collectionId of input.collectionIds) {
        for (const chunk of idChunks(saveIds)) {
          await db
            .delete(saveCollection)
            .where(
              and(
                eq(saveCollection.collectionId, collectionId),
                inArray(saveCollection.saveId, chunk),
              ),
            );
        }
      }

      return { updated: saveIds.length };
    }),
};
