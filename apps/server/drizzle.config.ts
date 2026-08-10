import dotenv from "dotenv";
import { defineConfig } from "drizzle-kit";
import { z } from "zod";

dotenv.config({
  path: "./.dev.vars",
});

const env = z
  .object({
    CLOUDFLARE_ACCOUNT_ID: z.string().min(1),
    CLOUDFLARE_DATABASE_ID: z.string().min(1),
    CLOUDFLARE_DATABASE_ID_PRODUCTION: z.string().min(1).optional(),
    CLOUDFLARE_D1_TOKEN: z.string().min(1),
  })
  .parse(process.env);

const isProduction = process.env.DRIZZLE_ENV === "production";
const databaseId = isProduction
  ? env.CLOUDFLARE_DATABASE_ID_PRODUCTION
  : env.CLOUDFLARE_DATABASE_ID;

if (!databaseId) {
  throw new Error(
    "CLOUDFLARE_DATABASE_ID_PRODUCTION must be set in .dev.vars to use DRIZZLE_ENV=production",
  );
}

export default defineConfig({
  schema: "./src/db/schema",
  out: "./src/db/migrations",
  // DOCS: https://orm.drizzle.team/docs/guides/d1-http-with-drizzle-kit
  dialect: "sqlite",
  driver: "d1-http",
  dbCredentials: {
    accountId: env.CLOUDFLARE_ACCOUNT_ID,
    databaseId,
    token: env.CLOUDFLARE_D1_TOKEN,
  },
});
