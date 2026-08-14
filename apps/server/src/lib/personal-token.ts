import { db } from "@/db";
import type { PersonalToken, TokenScope } from "@/db/schema/personal-token";
import { personalToken } from "@/db/schema/personal-token";
import { eq } from "drizzle-orm";

const TOKEN_PREFIX = "moss_pat_";
const TOKEN_BYTES = 32;
const DISPLAY_CHARS = 6;

function base64url(bytes: Uint8Array) {
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

export async function hashToken(token: string) {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function mintToken() {
  const secret = base64url(crypto.getRandomValues(new Uint8Array(TOKEN_BYTES)));
  return {
    token: `${TOKEN_PREFIX}${secret}`,
    prefix: `${TOKEN_PREFIX}${secret.slice(0, DISPLAY_CHARS)}`,
  };
}

export function bearerToken(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;

  const token = header.slice("Bearer ".length).trim();
  return token.startsWith(TOKEN_PREFIX) ? token : null;
}

export type TokenIdentity = { userId: string; scope: TokenScope };

/**
 * Resolves a personal token to the user it acts as. Returns null for anything
 * unknown, revoked or expired revocation is a row update rather than a
 * signature that has to age out, so a revoked token stops working on the very
 * next request.
 */
export async function identityFromToken(
  token: string,
): Promise<TokenIdentity | null> {
  const [row] = await db
    .select()
    .from(personalToken)
    .where(eq(personalToken.tokenHash, await hashToken(token)))
    .limit(1);

  if (!row || !usable(row)) return null;

  return { userId: row.userId, scope: row.scope };
}

function usable(row: PersonalToken) {
  if (row.revokedAt) return false;
  return !row.expiresAt || row.expiresAt.getTime() > Date.now();
}

export async function touchToken(token: string) {
  await db
    .update(personalToken)
    .set({ lastUsedAt: new Date() })
    .where(eq(personalToken.tokenHash, await hashToken(token)));
}
