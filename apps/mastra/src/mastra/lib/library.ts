import { MASTRA_RESOURCE_ID_KEY } from "@mastra/core/request-context";
import { z } from "zod";
import { env } from "./env";

const LIBRARY_AUDIENCE = "moss-library";

const TOKEN_TTL_SECONDS = 60;

const REQUEST_TIMEOUT_MS = 20_000;

export const libraryContextSchema = z.object({
  [MASTRA_RESOURCE_ID_KEY]: z.string().min(1),
});

type MaybeRequestContext = {
  requestContext?: { get: (key: string) => unknown };
};

function actingUserId(context: unknown) {
  const userId = (
    context as MaybeRequestContext | undefined
  )?.requestContext?.get(MASTRA_RESOURCE_ID_KEY);
  if (typeof userId !== "string" || !userId) {
    throw new Error("no authenticated user on this request");
  }
  return userId;
}

function base64url(bytes: Uint8Array | string) {
  const raw =
    typeof bytes === "string"
      ? bytes
      : String.fromCharCode(...new Uint8Array(bytes));
  return btoa(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function serviceToken(userId: string) {
  const now = Math.floor(Date.now() / 1000);

  const header = base64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = base64url(
    JSON.stringify({
      sub: userId,
      aud: LIBRARY_AUDIENCE,
      iat: now,
      exp: now + TOKEN_TTL_SECONDS,
    }),
  );

  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(env.MASTRA_PROXY_SECRET),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );

  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    new TextEncoder().encode(`${header}.${payload}`),
  );

  return `${header}.${payload}.${base64url(new Uint8Array(signature))}`;
}

export async function callLibrary<T>(
  context: unknown,
  procedure: string,
  input: unknown,
): Promise<T> {
  const userId = actingUserId(context);
  const token = await serviceToken(userId);

  const response = await fetch(
    `${env.MOSS_API_URL}/api/rpc/${procedure.replace(".", "/")}`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ json: input ?? {} }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    },
  );

  const body = (await response.json().catch(() => null)) as {
    json?: unknown;
    message?: string;
  } | null;

  if (!response.ok) {
    const detail =
      (body?.json as { message?: string } | undefined)?.message ??
      body?.message ??
      response.statusText;
    throw new Error(`${procedure} failed: ${detail}`);
  }

  return (body?.json ?? body) as T;
}
