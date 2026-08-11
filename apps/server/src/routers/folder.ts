import type { Folder } from "@/db/schema/folder";
import { ORPCError } from "@orpc/server";
import z from "zod";
import { protectedProcedure } from "../lib/orpc";

export type FolderListItem = Folder & { count: number };

export const folderRouter = {
  list: protectedProcedure.handler(
    async (): Promise<{ items: FolderListItem[] }> => {
      return { items: [] };
    },
  ),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        parentId: z.string().nullable().optional(),
      }),
    )
    .handler(async (): Promise<Folder> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  rename: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(80),
      }),
    )
    .handler(async (): Promise<Folder> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  move: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        parentId: z.string().nullable(),
      }),
    )
    .handler(async (): Promise<Folder> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  // Takes nested folders with it; the saves inside become unfiled.
  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async (): Promise<{ id: string }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),
};
