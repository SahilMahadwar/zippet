import { db } from "@/db";
import type { ExportArtifact } from "@/db/schema/export-artifact";
import { EXPORT_FORMATS, exportArtifact } from "@/db/schema/export-artifact";
import { ORPCError } from "@orpc/server";
import { env } from "cloudflare:workers";
import { and, desc, eq } from "drizzle-orm";
import z from "zod";
import { MAX_BULK_IDS } from "../lib/constants";
import { serverEnv } from "../lib/env";
import { collectExport, serialize } from "../lib/export";
import { protectedProcedure } from "../lib/orpc";
import { filterSchema } from "../lib/save-filters";

const RETENTION_DAYS = 7;

export function downloadUrl(id: string) {
  return new URL(`/api/exports/${id}`, serverEnv.BETTER_AUTH_URL).toString();
}

export type ExportResult = ExportArtifact & {
  url: string;
  truncated: boolean;
};

export type ExportListItem = ExportArtifact & { url: string };

export const exportRouter = {
  create: protectedProcedure
    .input(
      filterSchema.extend({
        format: z.enum(EXPORT_FORMATS),
        saveIds: z.array(z.string()).max(MAX_BULK_IDS).optional(),
      }),
    )
    .handler(async ({ input, context }): Promise<ExportResult> => {
      const userId = context.session.user.id;
      const { format, saveIds, ...filter } = input;

      const data = await collectExport(userId, filter, saveIds);
      const output = serialize(format, data);

      const objectKey = `exports/${userId}/${crypto.randomUUID()}`;
      await env.BUCKET.put(objectKey, output.body, {
        httpMetadata: { contentType: output.mimeType },
      });

      const [created] = await db
        .insert(exportArtifact)
        .values({
          userId,
          format,
          filename: output.filename,
          objectKey,
          byteSize: output.body.byteLength,
          saveCount: data.rows.length,
          expiresAt: new Date(
            Date.now() + RETENTION_DAYS * 24 * 60 * 60 * 1000,
          ),
        })
        .returning();

      if (!created) throw new ORPCError("INTERNAL_SERVER_ERROR");

      return {
        ...created,
        url: downloadUrl(created.id),
        truncated: data.truncated,
      };
    }),

  list: protectedProcedure.handler(
    async ({ context }): Promise<{ items: ExportListItem[] }> => {
      const rows = await db
        .select()
        .from(exportArtifact)
        .where(eq(exportArtifact.userId, context.session.user.id))
        .orderBy(desc(exportArtifact.createdAt));

      return {
        items: rows.map((row) => ({ ...row, url: downloadUrl(row.id) })),
      };
    },
  ),

  remove: protectedProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<{ id: string }> => {
      const [deleted] = await db
        .delete(exportArtifact)
        .where(
          and(
            eq(exportArtifact.id, input.id),
            eq(exportArtifact.userId, context.session.user.id),
          ),
        )
        .returning();

      if (!deleted) throw new ORPCError("NOT_FOUND");

      await env.BUCKET.delete(deleted.objectKey);
      return { id: deleted.id };
    }),
};
