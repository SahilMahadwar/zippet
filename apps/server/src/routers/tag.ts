import type { Tag } from "@/db/schema/tag";
import { MEMBERSHIP_SOURCES } from "@/db/schema/tag";
import { ORPCError } from "@orpc/server";
import z from "zod";
import { MAX_BULK_IDS } from "../lib/constants";
import { protectedProcedure } from "../lib/orpc";

export type TagListItem = Tag & { count: number };

const saveIdsSchema = z.array(z.string()).min(1).max(MAX_BULK_IDS);

export const tagRouter = {
  list: protectedProcedure
    .input(
      z.object({
        q: z.string().optional(),
        limit: z.number().int().min(1).max(200).default(200),
      }),
    )
    .handler(async (): Promise<{ items: TagListItem[] }> => {
      return { items: [] };
    }),

  create: protectedProcedure
    .input(z.object({ name: z.string().trim().min(1).max(64) }))
    .handler(async (): Promise<Tag> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  rename: protectedProcedure
    .input(
      z.object({
        id: z.string(),
        name: z.string().trim().min(1).max(64),
      }),
    )
    .handler(async (): Promise<Tag> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async (): Promise<{ id: string }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),

  assign: protectedProcedure
    .input(
      z.object({
        saveIds: saveIdsSchema,
        tagIds: z.array(z.string()).optional(),
        names: z.array(z.string().trim().min(1).max(64)).optional(),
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
        tagIds: z.array(z.string()).min(1),
      }),
    )
    .handler(async (): Promise<{ updated: number }> => {
      throw new ORPCError("NOT_IMPLEMENTED");
    }),
};
