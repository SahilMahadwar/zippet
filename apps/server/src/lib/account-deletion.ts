import { db } from "@/db";
import { save } from "@/db/schema/save";
import { env } from "cloudflare:workers";
import { eq } from "drizzle-orm";
import { forgetSaves } from "./embedding";

const OBJECT_PAGE = 500;

export async function purgeUserData(userId: string) {
  const rows = await db
    .select({ id: save.id })
    .from(save)
    .where(eq(save.userId, userId));

  await forgetSaves(rows.map((row) => row.id));

  let cursor: string | undefined;
  do {
    const listing = await env.BUCKET.list({
      prefix: `exports/${userId}/`,
      limit: OBJECT_PAGE,
      cursor,
    });

    if (listing.objects.length) {
      await env.BUCKET.delete(listing.objects.map((object) => object.key));
    }

    cursor = listing.truncated ? listing.cursor : undefined;
  } while (cursor);
}
