import { db } from "@/db";
import type { PersonalToken } from "@/db/schema/personal-token";
import { TOKEN_SCOPES, personalToken } from "@/db/schema/personal-token";
import { ORPCError } from "@orpc/server";
import { and, desc, eq } from "drizzle-orm";
import z from "zod";
import { personProcedure } from "../lib/orpc";
import { hashToken, mintToken } from "../lib/personal-token";

const MAX_EXPIRY_DAYS = 365;

// The hash is the credential. Nothing that leaves this router may carry it, or
// a token becomes readable from any later list call.
export type TokenListItem = Omit<PersonalToken, "tokenHash">;

export type CreatedToken = {
  token: TokenListItem;
  // The one and only time the plaintext exists outside the caller's client.
  secret: string;
};

const columns = {
  id: personalToken.id,
  userId: personalToken.userId,
  name: personalToken.name,
  prefix: personalToken.prefix,
  scope: personalToken.scope,
  lastUsedAt: personalToken.lastUsedAt,
  expiresAt: personalToken.expiresAt,
  revokedAt: personalToken.revokedAt,
  createdAt: personalToken.createdAt,
};

export const tokenRouter = {
  list: personProcedure.handler(
    async ({ context }): Promise<{ items: TokenListItem[] }> => {
      const items = await db
        .select(columns)
        .from(personalToken)
        .where(eq(personalToken.userId, context.session.user.id))
        .orderBy(desc(personalToken.createdAt));

      return { items };
    },
  ),

  create: personProcedure
    .input(
      z.object({
        name: z.string().trim().min(1).max(80),
        scope: z.enum(TOKEN_SCOPES),
        expiresInDays: z.number().int().min(1).max(MAX_EXPIRY_DAYS).optional(),
      }),
    )
    .handler(async ({ input, context }): Promise<CreatedToken> => {
      const { token, prefix } = mintToken();

      const [created] = await db
        .insert(personalToken)
        .values({
          userId: context.session.user.id,
          name: input.name,
          tokenHash: await hashToken(token),
          prefix,
          scope: input.scope,
          expiresAt: input.expiresInDays
            ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
            : null,
        })
        .returning(columns);

      if (!created) throw new ORPCError("INTERNAL_SERVER_ERROR");
      return { token: created, secret: token };
    }),

  // Revoked rather than deleted: the row keeps holding the hash, so the same
  // string can never be reissued, and the user can see that it was withdrawn.
  revoke: personProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<TokenListItem> => {
      const [revoked] = await db
        .update(personalToken)
        .set({ revokedAt: new Date() })
        .where(
          and(
            eq(personalToken.id, input.id),
            eq(personalToken.userId, context.session.user.id),
          ),
        )
        .returning(columns);

      if (!revoked) throw new ORPCError("NOT_FOUND");
      return revoked;
    }),

  remove: personProcedure
    .input(z.object({ id: z.string() }))
    .handler(async ({ input, context }): Promise<{ id: string }> => {
      const [deleted] = await db
        .delete(personalToken)
        .where(
          and(
            eq(personalToken.id, input.id),
            eq(personalToken.userId, context.session.user.id),
          ),
        )
        .returning({ id: personalToken.id });

      if (!deleted) throw new ORPCError("NOT_FOUND");
      return { id: deleted.id };
    }),
};
