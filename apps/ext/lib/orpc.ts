import { API_URL } from "@/lib/constants";
import { createORPCClient } from "@orpc/client";
import { RPCLink } from "@orpc/client/fetch";
import { createTanstackQueryUtils } from "@orpc/tanstack-query";
import { QueryCache, QueryClient } from "@tanstack/react-query";
import type { AppRouterClient } from "server";

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    // No toaster in the side panel — failures surface in the panel's own
    // DevTools console and in the components' error states.
    onError: (error) => {
      console.error("[orpc]", error);
    },
  }),
});

export const link = new RPCLink({
  url: `${API_URL}/api/rpc`,
  // The side panel is a different site from the API, so the session cookie
  // only rides along when the request is explicitly credentialed. It also
  // requires the server's cookies to be SameSite=None (see
  // apps/server/src/lib/auth.ts).
  fetch(url, options) {
    return fetch(url, {
      ...options,
      credentials: "include",
    });
  },
});

export const client: AppRouterClient = createORPCClient(link);

export const orpc = createTanstackQueryUtils(client);
