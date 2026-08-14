import { db } from "@/db";
import { user } from "@/db/schema/auth";
import type { Collection } from "@/db/schema/collection";
import { collection, saveCollection } from "@/db/schema/collection";
import type { Folder } from "@/db/schema/folder";
import { folder } from "@/db/schema/folder";
import type { Save } from "@/db/schema/save";
import { save } from "@/db/schema/save";
import { saveContent } from "@/db/schema/save-content";
import type { Tag } from "@/db/schema/tag";
import { saveTag, tag } from "@/db/schema/tag";
import { and, asc, desc, eq, inArray, lt, or } from "drizzle-orm";
import { idChunks } from "../chunk";
import type { SaveFilter } from "../save-filters";
import { buildFilters } from "../save-filters";

export const MAX_EXPORT_SAVES = 10_000;

const PAGE_SIZE = 500;

export type ExportRow = Save & {
  tags: string[];
  collections: string[];
  folderPath: string | null;
  content: string | null;
};

export type ExportData = {
  exportedAt: Date;
  owner: { id: string; name: string; email: string };
  rows: ExportRow[];
  tags: Tag[];
  collections: Collection[];
  folders: Folder[];
  truncated: boolean;
};

async function readSaves(userId: string, filter: SaveFilter) {
  const where = buildFilters(userId, filter);
  const rows: Save[] = [];

  let cursor: { savedAt: Date; id: string } | null = null;

  while (rows.length < MAX_EXPORT_SAVES) {
    const page: Save[] = await db
      .select()
      .from(save)
      .where(
        cursor
          ? and(
              ...where,
              or(
                lt(save.savedAt, cursor.savedAt),
                and(eq(save.savedAt, cursor.savedAt), lt(save.id, cursor.id)),
              ),
            )
          : and(...where),
      )
      .orderBy(desc(save.savedAt), desc(save.id))
      .limit(Math.min(PAGE_SIZE, MAX_EXPORT_SAVES - rows.length));

    rows.push(...page);

    const last = page.at(-1);
    if (!last || page.length < PAGE_SIZE) break;
    cursor = { savedAt: last.savedAt, id: last.id };
  }

  return rows;
}

async function namesBySave(saveIds: string[]) {
  const tags = new Map<string, string[]>();
  const collections = new Map<string, string[]>();
  if (!saveIds.length) return { tags, collections };

  for (const chunk of idChunks(saveIds)) {
    const [tagRows, collectionRows] = await Promise.all([
      db
        .select({ saveId: saveTag.saveId, name: tag.name })
        .from(saveTag)
        .innerJoin(tag, eq(tag.id, saveTag.tagId))
        .where(inArray(saveTag.saveId, chunk))
        .orderBy(asc(tag.name)),
      db
        .select({ saveId: saveCollection.saveId, name: collection.name })
        .from(saveCollection)
        .innerJoin(collection, eq(collection.id, saveCollection.collectionId))
        .where(inArray(saveCollection.saveId, chunk))
        .orderBy(asc(collection.name)),
    ]);

    for (const row of tagRows) {
      const list = tags.get(row.saveId);
      if (list) list.push(row.name);
      else tags.set(row.saveId, [row.name]);
    }
    for (const row of collectionRows) {
      const list = collections.get(row.saveId);
      if (list) list.push(row.name);
      else collections.set(row.saveId, [row.name]);
    }
  }

  return { tags, collections };
}

async function contentBySave(saveIds: string[]) {
  const text = new Map<string, string>();
  if (!saveIds.length) return text;

  for (const chunk of idChunks(saveIds)) {
    const rows = await db
      .select({ saveId: saveContent.saveId, text: saveContent.text })
      .from(saveContent)
      .where(inArray(saveContent.saveId, chunk));

    for (const row of rows) text.set(row.saveId, row.text);
  }

  return text;
}

function pathsFor(folders: Folder[]) {
  const byId = new Map(folders.map((row) => [row.id, row]));

  return (folderId: string | null) => {
    const segments: string[] = [];
    const seen = new Set<string>();

    let cursor = folderId;
    while (cursor && !seen.has(cursor)) {
      seen.add(cursor);
      const row = byId.get(cursor);
      if (!row) break;
      segments.unshift(row.name);
      cursor = row.parentId;
    }

    return segments.length ? segments.join("/") : null;
  };
}

export async function collectExport(
  userId: string,
  filter: SaveFilter,
  saveIds?: string[],
): Promise<ExportData> {
  const [owner] = await db
    .select({ id: user.id, name: user.name, email: user.email })
    .from(user)
    .where(eq(user.id, userId))
    .limit(1);

  if (!owner) throw new Error("no such user");

  const all = await readSaves(userId, filter);
  // An explicit id set narrows what the filter already scoped to this user, so
  // an unknown or someone else's id can only ever remove rows, never add one.
  const wanted = saveIds ? new Set(saveIds) : null;
  const rows = wanted ? all.filter((row) => wanted.has(row.id)) : all;

  const ids = rows.map((row) => row.id);
  const [{ tags, collections }, content, folders, allTags, allCollections] =
    await Promise.all([
      namesBySave(ids),
      contentBySave(ids),
      db
        .select()
        .from(folder)
        .where(eq(folder.userId, userId))
        .orderBy(asc(folder.name)),
      db
        .select()
        .from(tag)
        .where(eq(tag.userId, userId))
        .orderBy(asc(tag.name)),
      db
        .select()
        .from(collection)
        .where(eq(collection.userId, userId))
        .orderBy(asc(collection.name)),
    ]);

  const pathFor = pathsFor(folders);

  return {
    exportedAt: new Date(),
    owner,
    rows: rows.map((row) => ({
      ...row,
      tags: tags.get(row.id) ?? [],
      collections: collections.get(row.id) ?? [],
      folderPath: pathFor(row.folderId),
      content: content.get(row.id) ?? null,
    })),
    tags: allTags,
    collections: allCollections,
    folders,
    truncated: all.length >= MAX_EXPORT_SAVES,
  };
}
