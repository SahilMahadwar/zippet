import { z } from 'zod';

/**
 * Parsed at module load so a missing secret fails at boot rather than at the
 * first request — same rationale as `apps/server/src/lib/env.ts`.
 */
const envSchema = z.object({
  /**
   * Shared secret with the Cloudflare Worker. The Worker signs a short-lived
   * HS256 JWT with it; this server verifies it. Not an end-user credential —
   * the Worker has already authenticated the user via Better Auth.
   */
  MASTRA_PROXY_SECRET: z.string().min(32, {
    message: 'MASTRA_PROXY_SECRET must be at least 32 characters',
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
    .min(16, { message: 'MASTRA_STUDIO_TOKEN must be at least 16 characters' })
    .optional(),
});

export const env = envSchema.parse(process.env);
