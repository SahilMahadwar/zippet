import { db } from "@/db";
import { exportArtifact } from "@/db/schema/export-artifact";
import { env } from "cloudflare:workers";
import { inArray, lte } from "drizzle-orm";

const BATCH_SIZE = 100;

export async function sweepExpiredExports() {
  const expired = await db
    .select()
    .from(exportArtifact)
    .where(lte(exportArtifact.expiresAt, new Date()))
    .limit(BATCH_SIZE);

  if (!expired.length) return 0;

  await env.BUCKET.delete(expired.map((row) => row.objectKey));
  await db.delete(exportArtifact).where(
    inArray(
      exportArtifact.id,
      expired.map((row) => row.id),
    ),
  );

  return expired.length;
}
