/**
 * The API origin. Unlike `apps/web`, the extension can never fall back to
 * `window.location.origin` — that is `chrome-extension://<id>`, which serves no
 * API. Dev builds read the value from `.env`; production builds bake in the
 * deployed worker's origin.
 */
export const API_URL =
  import.meta.env.VITE_SERVER_URL || "https://moss.sahil.id";

/**
 * Where the sign-in hand-off sends the user. In production the SPA is served by
 * the same worker as the API, so the two origins coincide and the session
 * cookie set there is the one the side panel sends back.
 */
export const WEB_URL = import.meta.env.VITE_WEB_URL || API_URL;
