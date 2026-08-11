import type { Collection } from "@/db/schema/collection";
import { MEMBERSHIP_SOURCES } from "@/db/schema/tag";
import { ORPCError } from "@orpc/server";
import z from "zod";
import { MAX_BULK_IDS } from "../lib/constants";
import { protectedProcedure } from "../lib/orpc";

export type CollectionListItem = Collection & { count: number };

const saveIdsSchema = z.array(z.string()).min(1).max(MAX_BULK_IDS);

export const collectionRouter = {
  list: protectedProcedure
    .input(
      z.object({
        q: z.string().optional(),
        limit: z.number().int().min(1).max(200).default(200),
      }),
    )
    .handler(async (): Promise<{ items: CollectionListItem[] }> => {
      return { items: [] };
    }),

  create: protectedProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        description: z.string().trim().max(500).optional(),
      }),
    )
    .handler(async (): Promise<Collection> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(80).optional(),
        description: z.string().trim().max(500).nullable().optional(),
      }),
    )
    .handler(async (): Promise<Collection> => {
      throw new ORPCError("NOT_IMPLEMENTED");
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
    .handler(async (): Promise<{ id: string; moved: number }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  // Deletes the collection only. The saves inside it are left alone.
  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async (): Promise<{ id: string }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  assign: protectedProcedure
    .input(
      z.object({
        saveIds: saveIdsSchema,
        collectionIds: z.array(z.string()).min(1),
        source: z.enum(MEMBERSHIP_SOURCES).default("manual"),
      }),
    )
    .handler(async (): Promise<{ updated: number }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  unassign: protectedProcedure
    .input(
      z.object({
        saveIds: saveIdsSchema,
        collectionIds: z.array(z.string()).min(1),
      }),
    )
    .handler(async (): Promise<{ updated: number }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),
};
