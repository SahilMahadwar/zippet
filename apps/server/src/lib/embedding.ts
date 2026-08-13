import { db } from "@/db";
import type { Save } from "@/db/schema/save";
import { save } from "@/db/schema/save";
import { saveTag, tag } from "@/db/schema/tag";
import { env } from "cloudflare:workers";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { idChunks } from "./chunk";

const EMBEDDING_MODEL = "@cf/baai/bge-small-en-v1.5";

/** The model truncates past 512 tokens anyway; this keeps the request small. */
const MAX_EMBED_CHARS = 2_000;

/** Vectorize refuses a batch larger than this from a Worker. */
const MAX_UPSERT_BATCH = 1_000;

function embeddableText(row: Save, tagNames: string[]) {
  return [
    row.title,
    row.author,
    row.summary,
    tagNames.join(", "),
    row.previewText,
  ]
    .filter(Boolean)
    .join("\n")
    .slice(0, MAX_EMBED_CHARS);
}

async function embed(text: string | string[]) {
  const output = await env.AI.run(EMBEDDING_MODEL, { text });

  if (!("data" in output) || !output.data) {
    throw new Error("embedding model returned no vectors");
  }
  return output.data;
}

export async function embedQuery(query: string) {
  const [vector] = await embed(query.slice(0, MAX_EMBED_CHARS));
  if (!vector) throw new Error("embedding model returned no vectors");
  return vector;
}

async function tagNamesFor(saveIds: string[]) {
  const names = new Map<string, string[]>();
  if (!saveIds.length) return names;

  for (const chunk of idChunks(saveIds)) {
    const rows = await db
      .select({ saveId: saveTag.saveId, name: tag.name })
      .from(saveTag)
      .innerJoin(tag, eq(tag.id, saveTag.tagId))
      .where(inArray(saveTag.saveId, chunk));

    for (const row of rows) {
      const list = names.get(row.saveId);
      if (list) list.push(row.name);
      else names.set(row.saveId, [row.name]);
    }
  }

  return names;
}

export async function embedSaves(rows: Save[]) {
  if (!rows.length) return 0;

  const tagNames = await tagNamesFor(rows.map((row) => row.id));

  const data = await embed(
    rows.map((row) => embeddableText(row, tagNames.get(row.id) ?? [])),
  );

  const vectors = rows.flatMap((row, index) => {
    const values = data[index];
    if (!values) return [];

    return [
      {
        id: row.id,
        values,
        namespace: row.userId,
        metadata: {
          sourceType: row.sourceType,
          status: row.status,
          savedAt: row.savedAt.getTime(),
        },
      },
    ];
  });

  if (!vectors.length) return 0;

  for (let index = 0; index < vectors.length; index += MAX_UPSERT_BATCH) {
    await env.VECTORIZE.upsert(vectors.slice(index, index + MAX_UPSERT_BATCH));
  }

  const embeddedAt = new Date();
  for (const chunk of idChunks(vectors.map((vector) => vector.id))) {
    await db.update(save).set({ embeddedAt }).where(inArray(save.id, chunk));
  }

  return vectors.length;
}

export async function embedSave(saveId: string) {
  const [row] = await db
    .select()
    .from(save)
    .where(eq(save.id, saveId))
    .limit(1);
  if (!row) return 0;
  return embedSaves([row]);
}

export async function forgetSaves(saveIds: string[]) {
  if (!saveIds.length) return;

  for (const chunk of idChunks(saveIds)) {
    await env.VECTORIZE.deleteByIds(chunk);
  }
}

export async function embedBacklog(limit: number) {
  const rows = await db
    .select()
    .from(save)
    .where(and(eq(save.enrichmentStatus, "ready"), isNull(save.embeddedAt)))
    .limit(limit);

  return embedSaves(rows);
}
