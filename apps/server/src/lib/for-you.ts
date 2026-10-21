import { db } from "@/db";
import { saveCollection } from "@/db/schema/collection";
import { forYouDismissal } from "@/db/schema/for-you";
import type { Save } from "@/db/schema/save";
import { save } from "@/db/schema/save";
import { saveTag } from "@/db/schema/tag";
import { idChunks } from "./chunk";
import {
  and,
  count,
  eq,
  gte,
  inArray,
  isNull,
  lt,
  ne,
  notInArray,
  or,
} from "drizzle-orm";

// How far back evidence of an interest still counts.
const INTEREST_WINDOW_DAYS = 30;
// A save has to have sat unread this long before it counts as "resurfaced"
// rather than just "recent".
const MIN_AGE_DAYS = 14;
export const DISMISSAL_WINDOW_DAYS = 90;

// Bounds the work: the pool is scored in memory, and a wider one buys variety
// that the seeded pick already provides.
const CANDIDATE_POOL = 200;
// The slice the day's seed chooses from. Larger than the returned set, so two
// days differ without reaching far down the quality curve.
const SHORTLIST = 40;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The viewer's local date, as a stable key. A set that turned over at UTC
 * midnight would flip mid-evening for anyone well east of it.
 */
export function dayKey(tzOffsetMinutes: number, now = new Date()) {
  return new Date(now.getTime() + tzOffsetMinutes * 60_000)
    .toISOString()
    .slice(0, 10);
}

// A small deterministic hash, so the same (user, day, save) always scores the
// same. Nothing here needs to resist an adversary — it needs to be repeatable.
function hash(input: string) {
  let value = 2166136261;
  for (let i = 0; i < input.length; i++) {
    value ^= input.charCodeAt(i);
    value = Math.imul(value, 16777619);
  }
  return (value >>> 0) / 4294967296;
}

export type InterestProfile = {
  tags: Map<string, number>;
  collections: Map<string, number>;
};

/**
 * What the user has been paying attention to lately, as weights over their tags
 * and collections.
 *
 * Three kinds of evidence, deliberately weighted apart: a tag the user *typed*
 * onto a save is a person choosing a word, while an auto tag is written by the
 * pipeline minutes after capture and only restates when the save arrived.
 */
export async function interestProfile(
  userId: string,
  now = new Date(),
): Promise<InterestProfile> {
  const since = new Date(now.getTime() - INTEREST_WINDOW_DAYS * DAY_MS);

  const recentSaveIds = db
    .select({ id: save.id })
    .from(save)
    .where(
      and(
        eq(save.userId, userId),
        or(gte(save.savedAt, since), gte(save.lastOpenedAt, since)),
      ),
    );

  // Two aggregates rather than one CASE, so every date comparison goes through
  // a typed column and drizzle converts it. A Date interpolated into a raw
  // template reaches D1 as an object and is rejected outright.
  const [fromRecentSaves, fromManualTags, collectionRows] = await Promise.all([
    db
      .select({ tagId: saveTag.tagId, weight: count() })
      .from(saveTag)
      .where(inArray(saveTag.saveId, recentSaveIds))
      .groupBy(saveTag.tagId),
    db
      .select({ tagId: saveTag.tagId, weight: count() })
      .from(saveTag)
      .where(and(eq(saveTag.source, "manual"), gte(saveTag.createdAt, since)))
      .groupBy(saveTag.tagId),
    db
      .select({ collectionId: saveCollection.collectionId, weight: count() })
      .from(saveCollection)
      .where(inArray(saveCollection.saveId, recentSaveIds))
      .groupBy(saveCollection.collectionId),
  ]);

  const tags = new Map<string, number>();
  for (const row of fromRecentSaves) {
    tags.set(row.tagId, (tags.get(row.tagId) ?? 0) + Number(row.weight));
  }
  // A tag someone typed is worth more than one the pipeline inferred, so it
  // counts again on top of whatever the save itself contributed.
  for (const row of fromManualTags) {
    tags.set(row.tagId, (tags.get(row.tagId) ?? 0) + Number(row.weight) * 3);
  }

  return {
    tags,
    collections: new Map(
      collectionRows.map((row) => [row.collectionId, Number(row.weight)]),
    ),
  };
}

export type Candidate = Save & { tagIds: string[]; collectionIds: string[] };

/**
 * Saves eligible to be resurfaced: never opened, past the age floor, not
 * archived, and not recently dismissed.
 */
export async function candidates(
  userId: string,
  now = new Date(),
): Promise<Candidate[]> {
  const dismissedSince = new Date(now.getTime() - DISMISSAL_WINDOW_DAYS * DAY_MS);

  const suppressed = db
    .select({ saveId: forYouDismissal.saveId })
    .from(forYouDismissal)
    .where(
      and(
        eq(forYouDismissal.userId, userId),
        gte(forYouDismissal.dismissedAt, dismissedSince),
      ),
    );

  const rows = await db
    .select()
    .from(save)
    .where(
      and(
        eq(save.userId, userId),
        isNull(save.lastOpenedAt),
        lt(save.savedAt, new Date(now.getTime() - MIN_AGE_DAYS * DAY_MS)),
        ne(save.status, "archived"),
        notInArray(save.id, suppressed),
      ),
    )
    .limit(CANDIDATE_POOL);

  if (!rows.length) return [];

  const tagsBySave = new Map<string, string[]>();
  const collectionsBySave = new Map<string, string[]>();

  // D1 rejects a statement past 100 bound parameters, and the pool is larger
  // than that by design.
  for (const chunk of idChunks(rows.map((row) => row.id))) {
    const [tagRows, collectionRows] = await Promise.all([
      db
        .select({ saveId: saveTag.saveId, tagId: saveTag.tagId })
        .from(saveTag)
        .where(inArray(saveTag.saveId, chunk)),
      db
        .select({
          saveId: saveCollection.saveId,
          collectionId: saveCollection.collectionId,
        })
        .from(saveCollection)
        .where(inArray(saveCollection.saveId, chunk)),
    ]);

    for (const row of tagRows) {
      const list = tagsBySave.get(row.saveId);
      if (list) list.push(row.tagId);
      else tagsBySave.set(row.saveId, [row.tagId]);
    }
    for (const row of collectionRows) {
      const list = collectionsBySave.get(row.saveId);
      if (list) list.push(row.collectionId);
      else collectionsBySave.set(row.saveId, [row.collectionId]);
    }
  }

  return rows.map((row) => ({
    ...row,
    tagIds: tagsBySave.get(row.id) ?? [],
    collectionIds: collectionsBySave.get(row.id) ?? [],
  }));
}

/**
 * How much this save looks like something the user wants back today.
 *
 * Interest overlap dominates, but every term below is deliberately non-zero on
 * a cold library: with no profile at all the score degrades to age plus intent,
 * so picks still work on someone's first day.
 */
export function score(
  candidate: Candidate,
  profile: InterestProfile,
  now: Date,
) {
  let value = 0;

  for (const tagId of candidate.tagIds) {
    value += (profile.tags.get(tagId) ?? 0) * 2;
  }
  for (const collectionId of candidate.collectionIds) {
    value += profile.collections.get(collectionId) ?? 0;
  }

  // Older is better, but flattening off — a two-year-old save is not twice as
  // worth resurfacing as a one-year-old one.
  const ageDays = (now.getTime() - candidate.savedAt.getTime()) / DAY_MS;
  value += Math.log1p(ageDays) * 1.5;

  // The one place the user stated an intention about this save.
  if (candidate.status === "to_read") value += 4;

  // A card with nothing on it reads as broken, so it should not lead the day.
  if (!candidate.summary) value -= 3;
  if (!candidate.tagIds.length) value -= 1;

  return value;
}

/**
 * Why this save is being shown. The tag comes back as an id rather than a
 * sentence, because only the caller has hydrated the names.
 */
export type PickReason =
  | { kind: "to_read" }
  | { kind: "tag"; tagId: string }
  | { kind: "old" };

export type Pick = { save: Save; reason: PickReason };

function reasonFor(candidate: Candidate, profile: InterestProfile): PickReason {
  let best: { tagId: string; weight: number } | null = null;
  for (const tagId of candidate.tagIds) {
    const weight = profile.tags.get(tagId) ?? 0;
    if (weight > (best?.weight ?? 0)) best = { tagId, weight };
  }

  // The interest match is the more specific thing to say, so it wins over the
  // queue when there is one.
  if (best) return { kind: "tag", tagId: best.tagId };
  if (candidate.status === "to_read") return { kind: "to_read" };
  return { kind: "old" };
}

/**
 * Picks the day's set: score everything, take a shortlist, then let the day's
 * seed choose within it. Ordering by score alone would return the same saves
 * every day until one was opened or dismissed.
 */
export function pickForDay(
  pool: Candidate[],
  profile: InterestProfile,
  seed: string,
  limit: number,
  now = new Date(),
) {
  const shortlist = pool
    .map((candidate) => ({ candidate, value: score(candidate, profile, now) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, SHORTLIST);

  return shortlist
    .map((entry) => ({
      ...entry,
      roll: hash(`${seed}:${entry.candidate.id}`),
    }))
    .sort((a, b) => a.roll - b.roll)
    .slice(0, limit)
    .sort((a, b) => b.value - a.value)
    .map(({ candidate }) => ({
      save: candidate as Save,
      reason: reasonFor(candidate, profile),
    }));
}
