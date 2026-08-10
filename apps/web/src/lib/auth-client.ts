import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { auth } from "server";
import { API_URL } from "./constants";

export const authClient = createAuthClient({
  baseURL: `${API_URL}`,
  plugins: [inferAdditionalFields<typeof auth>()],
});
