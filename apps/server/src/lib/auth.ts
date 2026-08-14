import { db } from "@/db";
import * as schema from "@/db/schema/auth";
import { purgeUserData } from "@/lib/account-deletion";
import { ALLOWED_ORIGINS, isExtensionOrigin } from "@/lib/constants";
import { IS_PRODUCTION, serverEnv } from "@/lib/env";
import { expo } from "@better-auth/expo";
import { betterAuth, type BetterAuthOptions } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

export const auth = betterAuth<BetterAuthOptions>({
  database: drizzleAdapter(db, {
    provider: "sqlite",
    schema: schema,
  }),
  // Mobile schemes (moss://, exp://) are trusted for the future Expo app.
  //
  // A function rather than a plain array so the extension's origin can be
  // decided per request: its id is only known once the unpacked build is
  // loaded, so in dev we echo back whatever chrome-extension:// origin asks.
  trustedOrigins: (request) => {
    const origins: string[] = [
      ...ALLOWED_ORIGINS,
      "moss://",
      "moss://*",
      "exp://",
      "exp://**",
    ];
    const origin = request?.headers.get("origin");
    if (origin && isExtensionOrigin(origin, IS_PRODUCTION)) {
      origins.push(origin);
    }
    return origins;
  },
  plugins: [expo()],
  emailAndPassword: {
    enabled: true,
  },
  user: {
    deleteUser: {
      enabled: true,

      beforeDelete: (user) => purgeUserData(user.id),
    },
  },
  socialProviders: {
    google: {
      // Array so the server also accepts native-minted ID tokens whose
      // audience is the Web (or iOS) client id.
      clientId: [
        serverEnv.GOOGLE_WEB_CLIENT_ID,
        serverEnv.GOOGLE_IOS_CLIENT_ID,
      ].filter(Boolean) as string[],
      clientSecret: serverEnv.GOOGLE_CLIENT_SECRET,
      prompt: "select_account",
    },
  },
  // uncomment cookieCache setting when ready to deploy to Cloudflare using *.workers.dev domains
  session: {
    cookieCache: {
      enabled: true,
      maxAge: 60,
    },
  },
  secret: serverEnv.BETTER_AUTH_SECRET,
  baseURL: serverEnv.BETTER_AUTH_URL,
  advanced: {
    crossSubDomainCookies: {
      enabled: false, // Disabled - not needed for same-domain setup
    },
    defaultCookieAttributes: {
      httpOnly: true,
      // The extension's side panel (chrome-extension://…) is a different site
      // from the API, so "Lax" would drop the session cookie on every request
      // it makes. "None" is the only value that survives that hop, and Chrome
      // refuses "None" without Secure — which is fine in dev too, since
      // http://localhost counts as a trustworthy origin. The cost is that
      // plain-HTTP dev against a LAN IP no longer keeps a browser session;
      // @better-auth/expo is unaffected because it stores the cookie itself
      // and replays it as a header, where these attributes don't apply.
      sameSite: "None",
      path: "/",
      secure: true,
      // Deliberately NOT partitioned: a partitioned cookie is keyed to a
      // top-level site, which an extension page doesn't have.
    },
  },
});
