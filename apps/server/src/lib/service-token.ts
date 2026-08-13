import { verify } from "hono/jwt";
import { serverEnv } from "./env";

export const LIBRARY_AUDIENCE = "moss-library";

type ServiceClaims = { sub?: unknown; aud?: unknown };

export async function userIdFromServiceToken(request: Request) {
  const header = request.headers.get("authorization");
  if (!header?.startsWith("Bearer ")) return null;

  try {
    const claims = (await verify(
      header.slice("Bearer ".length),
      serverEnv.MASTRA_PROXY_SECRET,
      "HS256",
    )) as ServiceClaims;

    if (claims.aud !== LIBRARY_AUDIENCE) return null;
    return typeof claims.sub === "string" && claims.sub ? claims.sub : null;
  } catch {
    return null;
  }
}
