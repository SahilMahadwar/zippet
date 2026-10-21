import { db } from "@/db";
import { forYouDismissal } from "@/db/schema/for-you";
import { save } from "@/db/schema/save";
import { ORPCError } from "@orpc/server";
import { and, eq } from "drizzle-orm";
import z from "zod";
import type { PickReason } from "../lib/for-you";
import {
  candidates,
  dayKey,
  interestProfile,
  pickForDay,
} from "../lib/for-you";
import { protectedProcedure } from "../lib/orpc";
import type { SaveListItem } from "../lib/save-memberships";
import { withMemberships } from "../lib/save-memberships";

const DEFAULT_LIMIT = 6;
const MAX_LIMIT = 12;

// Minutes, and both signs are real: UTC+14 through UTC-12.
const MAX_TZ_OFFSET = 14 * 60;

export type ForYouPick = SaveListItem & { reason: string };

export type ForYouToday = {
  day: string;
  picks: ForYouPick[];
  // Distinguishes "your library has nothing old enough yet" from "you have
  // worked through today's set", which want different things said to them.
  hasCandidates: boolean;
};

// Composed here rather than in the picker, because only this layer has the tag
// names — the picker works in ids.
function sentenceFor(reason: PickReason | undefined, item: SaveListItem) {
  if (reason?.kind === "tag") {
    const name = item.tags.find((tag) => tag.id === reason.tagId)?.name;
    if (name) return `You've been reading about ${name}`;
  }
  if (reason?.kind === "to_read") return "From your to-read queue";
  return "Saved a while ago, never opened";
}

export const forYouRouter = {
  today: protectedProcedure
    .input(
      z.object({
        tzOffsetMinutes: z
          .number()
          .int()
          .min(-MAX_TZ_OFFSET)
          .max(MAX_TZ_OFFSET)
          .default(0),
        limit: z.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
      }),
    )
    .handler(async ({ input, context }): Promise<ForYouToday> => {
      const userId = context.session.user.id;
      const now = new Date();
      const day = dayKey(input.tzOffsetMinutes, now);

      const [profile, pool] = await Promise.all([
        interestProfile(userId, now),
        candidates(userId, now),
      ]);

      const picked = pickForDay(
        pool,
        profile,
        `${userId}:${day}`,
        input.limit,
        now,
      );
      const items = await withMemberships(picked.map((entry) => entry.save));

      return {
        day,
        hasCandidates: pool.length > 0,
        picks: items.map((item, index) => ({
          ...item,
          reason: sentenceFor(picked[index]?.reason, item),
        })),
      };
    }),

  dismiss: protectedProcedure
    .input(z.object({ saveId: z.string() }))
    .handler(async ({ input, context }): Promise<{ saveId: string }> => {
      const userId = context.session.user.id;

      const [owned] = await db
        .select({ id: save.id })
        .from(save)
        .where(and(eq(save.id, input.saveId), eq(save.userId, userId)))
        .limit(1);

      if (!owned) throw new ORPCError("NOT_FOUND");

      // Re-dismissing restarts the window rather than being ignored, which is
      // what a second "not now" means.
      await db
        .insert(forYouDismissal)
        .values({ userId, saveId: input.saveId })
        .onConflictDoUpdate({
          target: [forYouDismissal.userId, forYouDismissal.saveId],
          set: { dismissedAt: new Date() },
        });

      return { saveId: input.saveId };
    }),
};
