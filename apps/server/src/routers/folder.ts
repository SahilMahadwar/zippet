import { db } from "@/db";
import type { Folder } from "@/db/schema/folder";
import { folder } from "@/db/schema/folder";
import { save } from "@/db/schema/save";
import { ORPCError } from "@orpc/server";
import { and, asc, count, eq, ne } from "drizzle-orm";
import z from "zod";
import { protectedProcedure } from "../lib/orpc";
import { ownsFolder } from "../lib/ownership";

export type FolderListItem = Folder & { count: number };

async function wouldCycle(userId: string, id: string, parentId: string) {
  const rows = await db
    .select({ id: folder.id, parentId: folder.parentId })
    .from(folder)
    .where(eq(folder.userId, userId));

  const parents = new Map(rows.map((row) => [row.id, row.parentId]));

  let cursor: string | null = parentId;
  const visited = new Set<string>();
  while (cursor) {
    if (cursor === id) return true;
    if (visited.has(cursor)) return false;
    visited.add(cursor);
    cursor = parents.get(cursor) ?? null;
  }
  return false;
}

export const folderRouter = {
  list: protectedProcedure.handler(
    async ({ context }): Promise<{ items: FolderListItem[] }> => {
      const items = await db
        .select({
          id: folder.id,
          userId: folder.userId,
          parentId: folder.parentId,
          name: folder.name,
          createdAt: folder.createdAt,
          updatedAt: folder.updatedAt,
          count: count(save.id),
        })
        .from(folder)

        .leftJoin(
          save,
          and(eq(save.folderId, folder.id), ne(save.status, "archived")),
        )
        .where(eq(folder.userId, context.session.user.id))
        .groupBy(folder.id)
        .orderBy(asc(folder.name));

      return { items };
    },
  ),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        parentId: z.string().nullable().optional(),
      }),
    )
    .handler(async ({ input, context }): Promise<Folder> => {
      const userId = context.session.user.id;

      if (input.parentId && !(await ownsFolder(userId, input.parentId))) {
        throw new ORPCError("NOT_FOUND");
      }

      const [created] = await db
        .insert(folder)
        .values({
          userId,
          name: input.name,
          parentId: input.parentId ?? null,
        })
        .returning();

      if (!created) throw new ORPCError("INTERNAL_SERVER_ERROR");
      return created;
    }),

  rename: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(80),
      }),
    )
    .handler(async ({ input, context }): Promise<Folder> => {
      const [renamed] = await db
        .update(folder)
        .set({ name: input.name, updatedAt: new Date() })
        .where(
          and(
            eq(folder.id, input.id),
            eq(folder.userId, context.session.user.id),
          ),
        )
        .returning();

      if (!renamed) throw new ORPCError("NOT_FOUND");
      return renamed;
    }),

  move: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        parentId: z.string().nullable(),
      }),
    )
    .handler(async ({ input, context }): Promise<Folder> => {
      const userId = context.session.user.id;

      if (input.parentId !== null) {
        if (input.parentId === input.id) throw new ORPCError("BAD_REQUEST");
        if (!(await ownsFolder(userId, input.parentId))) {
          throw new ORPCError("NOT_FOUND");
        }
        if (await wouldCycle(userId, input.id, input.parentId)) {
          throw new ORPCError("BAD_REQUEST");
        }
      }

      const [moved] = await db
        .update(folder)
        .set({ parentId: input.parentId, updatedAt: new Date() })
        .where(and(eq(folder.id, input.id), eq(folder.userId, userId)))
        .returning();

      if (!moved) throw new ORPCError("NOT_FOUND");
      return moved;
    }),

  // Takes nested folders with it; the saves inside become unfiled.
  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<{ id: string }> => {
      const [deleted] = await db
        .delete(folder)
        .where(
          and(
            eq(folder.id, input.id),
            eq(folder.userId, context.session.user.id),
          ),
        )
        .returning({ id: folder.id });

      if (!deleted) throw new ORPCError("NOT_FOUND");
      return { id: deleted.id };
    }),
};
