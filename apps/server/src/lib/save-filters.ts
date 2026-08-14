import { db } from "@/db";
import { saveCollection } from "@/db/schema/collection";
import { SAVE_STATUSES, SOURCE_TYPES, save } from "@/db/schema/save";
import { saveTag } from "@/db/schema/tag";
import {
  countDistinct,
  eq,
  gte,
  inArray,
  isNull,
  lte,
  ne,
  or,
} from "drizzle-orm";
import z from "zod";

const MAX_FILTER_IDS = 50;

export const filterSchema = z.object({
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

export type SaveFilter = z.infer<typeof filterSchema>;

export function buildFilters(userId: string, input: SaveFilter) {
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
