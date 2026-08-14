import { db } from "@/db";
import { exportArtifact } from "@/db/schema/export-artifact";
import { auth } from "@/lib/auth";
import { ALLOWED_ORIGINS, isExtensionOrigin } from "@/lib/constants";
import type { Context } from "@/lib/context";
import { createContext } from "@/lib/context";
import { sweep } from "@/lib/enrichment";
import { IS_PRODUCTION, serverEnv } from "@/lib/env";
import { sweepExpiredExports } from "@/lib/export/sweep";
import { handleMcp } from "@/lib/mcp/server";
import {
  bearerToken,
  identityFromToken,
  touchToken,
} from "@/lib/personal-token";
import { appRouter } from "@/routers";
import { OpenAPIHandler } from "@orpc/openapi/fetch";
import { OpenAPIReferencePlugin } from "@orpc/openapi/plugins";
import { onError } from "@orpc/server";
import { RPCHandler } from "@orpc/server/fetch";
import { ZodToJsonSchemaConverter } from "@orpc/zod/zod4";

import { env } from "cloudflare:workers";
import { and, eq } from "drizzle-orm";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { sign } from "hono/jwt";
import { logger } from "hono/logger";

const app = new Hono();

app.use(logger());
app.use(
  "/*",
  cors({
    // Echo back web origins from the allow-list plus the mobile app schemes
    // (moss://, exp://) so the future Expo app can call the API, and the
    // extension's chrome-extension:// origin (see `isExtensionOrigin`).
    origin: (origin) => {
      if (!origin) return origin;
      if ((ALLOWED_ORIGINS as readonly string[]).includes(origin))
        return origin;
      if (origin.startsWith("moss://") || origin.startsWith("exp://"))
        return origin;
      if (isExtensionOrigin(origin, IS_PRODUCTION)) return origin;
      return null;
    },
    // The extra verbs and x-mastra-* headers are required by @mastra/client-js
    // and @mastra/react hitting the /api/agent/* proxy. These only matter in
    // dev, where the SPA is on :3001 and this worker on :3002; in production
    // the SPA is served from this same origin and never preflights.
    //
    // The header list must be exhaustive: CORS has no prefix wildcard, and the
    // literal "*" is ignored when credentials are allowed. If Mastra adds a
    // header, the preflight fails with "Request header field ... is not allowed"
    // and the request never reaches the worker.
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "x-mastra-client-type",
      "x-mastra-dev-playground",
    ],
    credentials: true,
  }),
);

app.on(["POST", "GET"], "/api/auth/*", (c) => auth.handler(c.req.raw));

/**
 * Single catch-all proxy to the Mastra agent service.
 *
 * Mastra's HTTP surface is uniform and already parameterised
 * (`/api/agents/:agentId/stream`, `/api/memory/threads`,
 * `/api/workflows/:workflowId/...`), so adding an agent, tool, or workflow never
 * requires touching this route — the ids are just path segments. `/api/agent` is
 * stripped and replaced with Mastra's own `/api` prefix.
 *
 * Auth is split in two: here we verify the *end user* with the Better Auth
 * session cookie (same-origin, so it arrives for free), then mint a short-lived
 * HS256 JWT carrying their id. Mastra verifies that JWT and derives the memory
 * resource ID from `sub` via `mapUserToResourceId`, which takes precedence over
 * anything in the request body — so the browser cannot name someone else's
 * resource and read their threads.
 */
const MASTRA_TOKEN_TTL_SECONDS = 60;

// Hop-by-hop and origin-specific headers that must not be forwarded upstream.
const STRIPPED_PROXY_HEADERS = [
  "cookie",
  "authorization",
  "host",
  "connection",
  "content-length",
];

app.all("/api/agent/*", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const now = Math.floor(Date.now() / 1000);
  const token = await sign(
    { sub: session.user.id, iat: now, exp: now + MASTRA_TOKEN_TTL_SECONDS },
    serverEnv.MASTRA_PROXY_SECRET,
  );

  const url = new URL(c.req.url);
  const target = new URL(
    url.pathname.replace(/^\/api\/agent/, "/api") + url.search,
    serverEnv.MASTRA_URL,
  );

  const headers = new Headers(c.req.raw.headers);
  for (const name of STRIPPED_PROXY_HEADERS) headers.delete(name);
  headers.set("Authorization", `Bearer ${token}`);
  // Mastra routes on this header: "studio" selects the Studio auth provider
  // instead of the JWT one. Pin it so nothing arriving through the proxy can
  // pick that route — @mastra/client-js sends "js" anyway.
  headers.set("x-mastra-client-type", "js");

  const hasBody = c.req.method !== "GET" && c.req.method !== "HEAD";

  try {
    // The response is returned as-is so the ReadableStream passes through
    // unbuffered — reading it here (e.g. `await res.text()`) would collapse
    // streaming into a single blob delivered at the end.
    return await fetch(target, {
      method: c.req.method,
      headers,
      body: hasBody ? c.req.raw.body : undefined,
      // Required by fetch whenever the request body is a stream.
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
  } catch (error) {
    console.error("[mastra-proxy]", target.pathname, error);
    return c.json(
      {
        error: "Agent service unreachable",
        detail: error instanceof Error ? error.message : String(error),
      },
      502,
    );
  }
});

/**
 * The library over MCP, for Claude, Cursor and anything else that speaks it.
 *
 * A personal token is accepted here and, apart from fetching an export it just
 * created, nowhere else. That is what makes its scope mean something: the RPC
 * surface has no notion of read-versus-write, so a token that resolved to a
 * session there would reach every procedure including bulk delete. Confining it
 * to this route makes the scope a property of which tools get listed and
 * dispatched, and no destructive tool is listed at all — the agent's delete is
 * safe because a person approves the exact id set first, and there is no
 * equivalent of that here.
 */
app.post("/api/mcp", async (c) => {
  const token = bearerToken(c.req.raw);
  const identity = token ? await identityFromToken(token) : null;

  if (!token || !identity) {
    return c.json(
      { jsonrpc: "2.0", id: null, error: { code: -32001, message: "Unauthorized" } },
      401,
      { "WWW-Authenticate": 'Bearer realm="moss"' },
    );
  }

  const payload = await c.req.json().catch(() => null);

  const reply = await handleMcp(payload, identity.scope, {
    session: {
      user: { id: identity.userId },
      session: { userId: identity.userId },
    },
    signedInPerson: false,
    waitUntil: (promise) => c.executionCtx.waitUntil(promise),
  } as Context);

  c.executionCtx.waitUntil(touchToken(token));

  return "body" in reply ? c.json(reply.body, reply.status) : c.body(null, 202);
});

// The transport allows a server to offer a stream here; this one answers every
// request on the POST, so there is nothing to open.
app.get("/api/mcp", (c) => c.text("Method Not Allowed", 405));

/**
 * The one place a personal token reaches outside `/api/mcp`. An MCP client that
 * can create an export but not fetch it would be handing back a link only a
 * browser session can open, so this route takes either credential.
 */
async function downloadUserId(request: Request) {
  const session = await auth.api.getSession({ headers: request.headers });
  if (session?.user) return session.user.id;

  const token = bearerToken(request);
  if (!token) return null;

  const identity = await identityFromToken(token);
  return identity?.userId ?? null;
}

app.get("/api/exports/:id", async (c) => {
  const userId = await downloadUserId(c.req.raw);
  if (!userId) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  const [row] = await db
    .select()
    .from(exportArtifact)
    .where(
      and(
        eq(exportArtifact.id, c.req.param("id")),
        eq(exportArtifact.userId, userId),
      ),
    )
    .limit(1);

  if (!row) return c.notFound();

  const object = await env.BUCKET.get(row.objectKey);
  if (!object) return c.notFound();

  return c.newResponse(object.body, 200, {
    "Content-Type":
      object.httpMetadata?.contentType ?? "application/octet-stream",
    "Content-Disposition": `attachment; filename="${row.filename}"`,
    // A copy of someone's library must not sit in a shared cache.
    "Cache-Control": "private, no-store",
  });
});

app.post("/api/uploads", async (c) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "Unauthorized" }, 401);
  }
  const form = await c.req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return c.json({ error: "Expected a 'file' form field" }, 400);
  }
  const ext = file.name.includes(".")
    ? file.name.split(".").pop()!.toLowerCase()
    : "bin";
  const key = `uploads/${crypto.randomUUID()}.${ext}`;
  await env.BUCKET.put(key, file, {
    httpMetadata: {
      contentType: file.type || "application/octet-stream",
    },
  });
  return c.json({ key });
});

app.get("/api/uploads/:key{.+}", async (c) => {
  const object = await env.BUCKET.get(c.req.param("key"));
  if (!object) {
    return c.notFound();
  }
  return c.newResponse(object.body, 200, {
    "Content-Type":
      object.httpMetadata?.contentType ?? "application/octet-stream",
    "Cache-Control": "public, max-age=31536000, immutable",
  });
});

export const apiHandler = new OpenAPIHandler(appRouter, {
  plugins: [
    new OpenAPIReferencePlugin({
      schemaConverters: [new ZodToJsonSchemaConverter()],
    }),
  ],
  interceptors: [
    onError((error) => {
      console.error(error);
    }),
  ],
});

export const rpcHandler = new RPCHandler(appRouter, {
  interceptors: [
    onError((error) => {
      console.error(error);
    }),
  ],
});

app.use("/*", async (c, next) => {
  const context = await createContext({ context: c });

  const rpcResult = await rpcHandler.handle(c.req.raw, {
    prefix: "/api/rpc",
    context: context,
  });

  if (rpcResult.matched) {
    return c.newResponse(rpcResult.response.body, rpcResult.response);
  }

  const apiResult = await apiHandler.handle(c.req.raw, {
    prefix: "/api/api-reference",
    context: context,
  });

  if (apiResult.matched) {
    return c.newResponse(apiResult.response.body, apiResult.response);
  }

  await next();
});

app.get("/api", (c) => {
  return c.text("OK");
});

export default {
  fetch: app.fetch,

  scheduled: (async (_event, _env, ctx) => {
    ctx.waitUntil(
      sweep().catch((error) => {
        console.error("[enrichment-sweep]", error);
      }),
    );
    ctx.waitUntil(
      sweepExpiredExports().catch((error) => {
        console.error("[export-sweep]", error);
      }),
    );
  }) satisfies ExportedHandlerScheduledHandler,
};
