import { env } from "cloudflare:workers";
import { z } from "zod";

const schema = z.object({
  NODE_ENV: z.enum(["development", "production"]).default("development"),

  BETTER_AUTH_SECRET: z.string().min(1),
  BETTER_AUTH_URL: z.url(),

  GOOGLE_WEB_CLIENT_ID: z.string().min(1),
  GOOGLE_CLIENT_SECRET: z.string().min(1),

  GOOGLE_IOS_CLIENT_ID: z.string().optional(),

  // Mastra agent service, reached through the /api/agent/* proxy.
  MASTRA_URL: z.url(),
  MASTRA_PROXY_SECRET: z.string().min(32),

  ENRICHMENT_SWEEP_ENABLED: z.stringbool().default(false),
  ENRICHMENT_BATCH_SIZE: z.coerce.number().int().min(1).max(50).default(5),

  ENRICHMENT_DAILY_LIMIT: z.coerce.number().int().min(0).default(200),

  EMBEDDING_SWEEP_ENABLED: z.stringbool().default(true),

  EMBEDDING_BATCH_SIZE: z.coerce.number().int().min(1).max(200).default(50),
});

export const serverEnv = schema.parse(env);

export const IS_PRODUCTION = serverEnv.NODE_ENV === "production";
