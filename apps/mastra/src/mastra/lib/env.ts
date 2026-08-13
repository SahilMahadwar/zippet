import { z } from "zod";

/**
 * Parsed at module load so a missing secret fails at boot rather than at the
 * first request — same rationale as `apps/server/src/lib/env.ts`.
 */
const envSchema = z.object({
  OPENROUTER_API_KEY: z.string().min(1, {
    message: "OPENROUTER_API_KEY is required for the models this service uses",
  }),

  /**
   * Shared secret with the Cloudflare Worker. The Worker signs a short-lived
   * HS256 JWT with it; this server verifies it. Not an end-user credential —
   * the Worker has already authenticated the user via Better Auth.
   */
  MASTRA_PROXY_SECRET: z.string().min(32, {
    message: "MASTRA_PROXY_SECRET must be at least 32 characters",
  }),

  /**
   * Password for the Mastra Studio login screen. Unrelated to the Worker
   * handshake above — Studio authenticates separately (see `lib/auth.ts`).
   *
   * Optional on purpose: without it Studio simply stays locked, which is the
   * right default for a deploy, rather than failing the whole server at boot.
   */
  MASTRA_STUDIO_TOKEN: z
    .string()
    .min(16, { message: "MASTRA_STUDIO_TOKEN must be at least 16 characters" })
    .optional(),

  NODE_ENV: z.enum(["development", "production"]).default("development"),

  MOSS_API_URL: z.url().default("http://localhost:3002"),

  TURSO_DATABASE_URL: z.url().optional(),
  TURSO_AUTH_TOKEN: z.string().min(1).optional(),
});

export const env = envSchema.parse(process.env);

if (!env.TURSO_DATABASE_URL) {
  console.warn(
    '[storage] TURSO_DATABASE_URL is unset — agent state is a local file. Fine on a machine that keeps its disk; on a hosted instance the filesystem is ephemeral, so a suspended tool approval would be lost and a delete confirmation would fail with "snapshot not found".',
  );
}
