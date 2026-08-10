import { MastraJwtAuth } from '@mastra/auth';
import { SimpleAuth } from '@mastra/core/server';

import { env } from './env';

/**
 * Verifies that a request really came from the Cloudflare Worker, which is what
 * authenticates end users via Better Auth before minting this short-lived
 * HS256 JWT.
 *
 * `mapUserToResourceId` is the load-bearing part: Mastra gives the resource ID
 * derived here **precedence over** any `memory.resource` in the request body,
 * so a client cannot read another user's threads by naming their resource ID.
 */
export const proxyAuth = new MastraJwtAuth({
  secret: env.MASTRA_PROXY_SECRET,
  mapUserToResourceId: (payload) =>
    typeof payload.sub === 'string' ? payload.sub : null,
});

/**
 * Studio authenticates separately from the API. Mastra routes on the
 * `x-mastra-client-type` header: `studio` uses this provider, everything else
 * (the Worker, `@mastra/client-js`) falls through to `proxyAuth`.
 *
 * Studio has no way to obtain a Worker-minted JWT — `MastraJwtAuth` exposes no
 * login method, so Studio renders a dead-end "Authentication Required" card
 * instead of a form. `SimpleAuth` gives it a real one: any email plus
 * `MASTRA_STUDIO_TOKEN` as the password, which sets a 24h `mastra-token`
 * cookie. It is exempt from Mastra's EE license requirement.
 *
 * Studio's threads are pinned to their own memory resource, so poking at the
 * agent here never touches a real user's history.
 */
export const studioAuth = env.MASTRA_STUDIO_TOKEN
  ? new SimpleAuth({
      tokens: {
        [env.MASTRA_STUDIO_TOKEN]: { id: 'studio-dev', name: 'Studio' },
      },
      mapUserToResourceId: (user) => user.id,
    })
  : undefined;
