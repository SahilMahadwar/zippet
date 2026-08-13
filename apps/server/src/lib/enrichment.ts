import { db } from "@/db";
import {
  collection,
  collectionSlug,
  saveCollection,
} from "@/db/schema/collection";
import type { Save } from "@/db/schema/save";
import { save } from "@/db/schema/save";
import { saveTag, tag, tagSlug } from "@/db/schema/tag";
import { and, asc, count, eq, gte, inArray, lt, or, sql } from "drizzle-orm";
import { sign } from "hono/jwt";
import { contentFor } from "./content";
import { embedBacklog, embedSave } from "./embedding";
import { serverEnv } from "./env";

const MASTRA_TOKEN_TTL_SECONDS = 120;
const WORKFLOW_ID = "enrichSave";
const WORKFLOW_TIMEOUT_MS = 90_000;

const MAX_ATTEMPTS = 3;
const STALE_CLAIM_MINUTES = 15;
const RETRY_AFTER_MINUTES = 5;

const MAX_TAGS_PER_SAVE = 5;
const MAX_COLLECTIONS_PER_SAVE = 2;
const VOCABULARY_LIMIT = 60;

type EnrichmentResult = {
  summary: string;
  keyInsight?: string;
  bestFor?: string;
  recommendation?: string;
  tags: string[];
  collections: { name: string; description?: string }[];
};

function dueForEnrichment() {
  const staleBefore = new Date(Date.now() - STALE_CLAIM_MINUTES * 60_000);
  const retryBefore = new Date(Date.now() - RETRY_AFTER_MINUTES * 60_000);

  return and(
    lt(save.enrichmentAttempts, MAX_ATTEMPTS),
    or(
      eq(save.enrichmentStatus, "pending"),
      and(
        eq(save.enrichmentStatus, "processing"),
        lt(save.updatedAt, staleBefore),
      ),
      and(eq(save.enrichmentStatus, "failed"), lt(save.updatedAt, retryBefore)),
    ),
  );
}

async function claim(saveId: string, respectRetryDelay = true) {
  const [claimed] = await db
    .update(save)
    .set({
      enrichmentStatus: "processing",
      enrichmentAttempts: sql`${save.enrichmentAttempts} + 1`,
      updatedAt: new Date(),
    })
    .where(
      respectRetryDelay
        ? and(eq(save.id, saveId), dueForEnrichment())
        : and(eq(save.id, saveId), lt(save.enrichmentAttempts, MAX_ATTEMPTS)),
    )
    .returning();

  return claimed ?? null;
}

async function vocabularyFor(userId: string) {
  const [tags, collections] = await Promise.all([
    db
      .select({ name: tag.name })
      .from(tag)
      .where(eq(tag.userId, userId))
      .limit(VOCABULARY_LIMIT),
    db
      .select({ name: collection.name })
      .from(collection)
      .where(eq(collection.userId, userId))
      .limit(VOCABULARY_LIMIT),
  ]);

  return {
    tags: tags.map((row) => row.name),
    collections: collections.map((row) => row.name),
  };
}

async function runWorkflow(row: Save): Promise<EnrichmentResult> {
  const now = Math.floor(Date.now() / 1000);
  const token = await sign(
    { sub: row.userId, iat: now, exp: now + MASTRA_TOKEN_TTL_SECONDS },
    serverEnv.MASTRA_PROXY_SECRET,
  );

  const headers = {
    "content-type": "application/json",
    authorization: `Bearer ${token}`,
    "x-mastra-client-type": "js",
  };

  const [content, vocabulary] = await Promise.all([
    contentFor(row),
    vocabularyFor(row.userId),
  ]);

  const base = new URL(serverEnv.MASTRA_URL);
  const createRun = new URL(`/api/workflows/${WORKFLOW_ID}/create-run`, base);

  const runResponse = await fetch(createRun, {
    method: "POST",
    headers,
    body: "{}",
    signal: AbortSignal.timeout(WORKFLOW_TIMEOUT_MS),
  });

  if (!runResponse.ok) {
    throw new Error(
      `create-run ${runResponse.status}: ${await runResponse.text()}`,
    );
  }

  const { runId } = (await runResponse.json()) as { runId: string };

  const start = new URL(
    `/api/workflows/${WORKFLOW_ID}/start-async?runId=${encodeURIComponent(runId)}`,
    base,
  );

  const startResponse = await fetch(start, {
    method: "POST",
    headers,
    body: JSON.stringify({
      inputData: {
        title: row.title,
        url: row.canonicalUrl,
        sourceType: row.sourceType,
        author: row.author ?? undefined,
        content,
        existingTags: vocabulary.tags,
        existingCollections: vocabulary.collections,
        maxTags: MAX_TAGS_PER_SAVE,
        maxCollections: MAX_COLLECTIONS_PER_SAVE,
      },
    }),
    signal: AbortSignal.timeout(WORKFLOW_TIMEOUT_MS),
  });

  if (!startResponse.ok) {
    throw new Error(
      `start-async ${startResponse.status}: ${await startResponse.text()}`,
    );
  }

  const outcome = (await startResponse.json()) as {
    status: string;
    result?: EnrichmentResult;
    error?: unknown;
  };

  if (outcome.status !== "success" || !outcome.result) {
    throw new Error(
      `workflow ${outcome.status}: ${JSON.stringify(outcome.error ?? null)}`,
    );
  }

  return outcome.result;
}

async function attachTags(row: Save, names: string[]) {
  const bySlug = new Map<string, string>();
  for (const name of names) {
    const slug = tagSlug(name);
    if (slug) bySlug.set(slug, name.trim());
  }
  if (!bySlug.size) return;

  const slugs = [...bySlug.keys()];

  await db
    .insert(tag)
    .values(
      [...bySlug].map(([slug, name]) => ({ userId: row.userId, name, slug })),
    )
    .onConflictDoNothing({ target: [tag.userId, tag.slug] });

  const rows = await db
    .select({ id: tag.id })
    .from(tag)
    .where(and(eq(tag.userId, row.userId), inArray(tag.slug, slugs)));

  if (!rows.length) return;

  await db
    .insert(saveTag)
    .values(
      rows.map((t) => ({
        saveId: row.id,
        tagId: t.id,
        source: "auto" as const,
      })),
    )
    .onConflictDoNothing();
}

async function attachCollections(
  row: Save,
  proposals: { name: string; description?: string }[],
) {
  const bySlug = new Map<string, { name: string; description?: string }>();
  for (const proposal of proposals) {
    const slug = collectionSlug(proposal.name);
    if (slug) {
      bySlug.set(slug, {
        name: proposal.name.trim(),
        description: proposal.description,
      });
    }
  }
  if (!bySlug.size) return;

  const slugs = [...bySlug.keys()];

  await db
    .insert(collection)
    .values(
      [...bySlug].map(([slug, value]) => ({
        userId: row.userId,
        name: value.name,
        slug,
        description: value.description,
        origin: "auto" as const,
      })),
    )
    .onConflictDoNothing({ target: [collection.userId, collection.slug] });

  const rows = await db
    .select({ id: collection.id })
    .from(collection)
    .where(
      and(eq(collection.userId, row.userId), inArray(collection.slug, slugs)),
    );

  if (!rows.length) return;

  await db
    .insert(saveCollection)
    .values(
      rows.map((c) => ({
        saveId: row.id,
        collectionId: c.id,
        source: "auto" as const,
      })),
    )
    .onConflictDoNothing();
}

async function enrichedToday(userId: string) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: count() })
    .from(save)
    .where(and(eq(save.userId, userId), gte(save.enrichedAt, since)));

  return row?.n ?? 0;
}

export type EnrichOutcome = "enriched" | "skipped" | "over-limit" | "failed";

export async function enrichOne(
  saveId: string,
  options: { immediate?: boolean } = {},
): Promise<EnrichOutcome> {
  // A regenerate is a person asking for it now, so it skips the retry backoff
  // that exists to keep the sweep off a service that is still down.
  const row = await claim(saveId, !options.immediate);
  if (!row) return "skipped";

  if ((await enrichedToday(row.userId)) >= serverEnv.ENRICHMENT_DAILY_LIMIT) {
    // Put it back rather than burning an attempt on it — the save did nothing
    // wrong and should be picked up again once the window rolls over.
    await db
      .update(save)
      .set({
        enrichmentStatus: "pending",
        enrichmentAttempts: sql`max(${save.enrichmentAttempts} - 1, 0)`,
        updatedAt: new Date(),
      })
      .where(eq(save.id, row.id));
    return "over-limit";
  }

  try {
    const result = await runWorkflow(row);

    const detail = [
      result.keyInsight && `Key insight: ${result.keyInsight}`,
      result.bestFor && `Best for: ${result.bestFor}`,
      result.recommendation && `Recommendation: ${result.recommendation}`,
    ].filter(Boolean);

    const summary = detail.length
      ? `${result.summary}\n\n${detail.join("\n")}`
      : result.summary;

    await db
      .update(save)
      .set({
        summary,
        enrichmentStatus: "ready",
        enrichmentError: null,
        enrichedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(save.id, row.id));

    await attachTags(row, result.tags);
    await attachCollections(row, result.collections);

    try {
      await embedSave(row.id);
    } catch (error) {
      console.error("[embedding]", row.id, error);
    }

    return "enriched";
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    console.error("[enrichment]", row.id, message);

    await db
      .update(save)
      .set({
        enrichmentStatus: "failed",
        enrichmentError: message.slice(0, 500),
        updatedAt: new Date(),
      })
      .where(eq(save.id, row.id));

    return "failed";
  }
}

async function embedSweep() {
  if (!serverEnv.EMBEDDING_SWEEP_ENABLED) return 0;

  try {
    return await embedBacklog(serverEnv.EMBEDDING_BATCH_SIZE);
  } catch (error) {
    console.error("[embedding-sweep]", error);
    return 0;
  }
}

export async function sweep() {
  if (!serverEnv.ENRICHMENT_SWEEP_ENABLED) {
    const embedded = await embedSweep();
    console.log("[enrichment-sweep] disabled", { embedded });
    return { claimed: 0, embedded };
  }

  const due = await db
    .select({ id: save.id })
    .from(save)
    .where(dueForEnrichment())
    // Oldest first, so a backlog drains in the order it built up rather than in
    // whatever order the scan happens to return.
    .orderBy(asc(save.savedAt))
    .limit(serverEnv.ENRICHMENT_BATCH_SIZE);

  const outcomes: Record<string, number> = {};
  for (const row of due) {
    const outcome = await enrichOne(row.id);
    outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
  }

  const embedded = await embedSweep();

  console.log("[enrichment-sweep]", due.length, "due", outcomes, {
    embedded,
  });
  return { claimed: due.length, embedded };
}
