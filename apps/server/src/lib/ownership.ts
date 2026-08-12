import { db } from "@/db";
import { folder } from "@/db/schema/folder";
import { save } from "@/db/schema/save";
import { and, eq, inArray } from "drizzle-orm";
import { idChunks } from "./chunk";

export async function ownedSaveIds(userId: string, saveIds: string[]) {
  const owned: string[] = [];
  for (const chunk of idChunks(saveIds)) {
    const rows = await db
      .select({ id: save.id })
      .from(save)
      .where(and(eq(save.userId, userId), inArray(save.id, chunk)));
    for (const row of rows) owned.push(row.id);
  }
  return owned;
}

export async function ownsFolder(userId: string, folderId: string) {
  const [row] = await db
    .select({ id: folder.id })
    .from(folder)
    .where(and(eq(folder.id, folderId), eq(folder.userId, userId)))
    .limit(1);

  return row !== undefined;
}
