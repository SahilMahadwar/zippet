import { db } from "@/db";
import { collection, saveCollection } from "@/db/schema/collection";
import type { Save } from "@/db/schema/save";
import type { MembershipSource } from "@/db/schema/tag";
import { saveTag, tag } from "@/db/schema/tag";
import { asc, eq, inArray } from "drizzle-orm";
import { idChunks } from "./chunk";

export type SaveListItem = Save & {
  tags: { id: string; name: string; slug: string; source: MembershipSource }[];
  collections: { id: string; name: string; slug: string }[];
};

/**
 * Two queries keyed on the page's ids, both landing on the join tables' primary
 * key. A batch endpoint instead would put a render waterfall on every card.
 */
export async function membershipsFor(saveIds: string[]) {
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

export async function withMemberships(rows: Save[]): Promise<SaveListItem[]> {
  const memberships = await membershipsFor(rows.map((row) => row.id));
  return rows.map((row) => ({
    ...row,
    tags: memberships.tags.get(row.id) ?? [],
    collections: memberships.collections.get(row.id) ?? [],
  }));
}
