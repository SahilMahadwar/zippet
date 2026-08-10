import { API_URL } from "@/lib/constants";
import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { auth } from "server";

export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [inferAdditionalFields<typeof auth>()],
  // Same reason as the oRPC link: cross-site requests from the side panel drop
  // the session cookie unless they are credentialed.
  fetchOptions: {
    credentials: "include",
  },
});
