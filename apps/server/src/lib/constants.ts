export const MAX_BULK_IDS = 500;

/**
 * Origins of the browser extension's pages (`apps/ext`). The side panel runs on
 * `chrome-extension://<id>`, which is a different site from the API, so Better
 * Auth rejects its requests unless the id is trusted here.
 *
 * An unpacked extension's id is derived from its install path, so it differs
 * per machine. Add your local id (copy it from chrome://extensions) plus the
 * published one; `isExtensionOrigin` below waives this in dev.
 */
export const EXTENSION_ORIGINS = [] as const satisfies readonly string[];

/**
 * Whether `origin` is an extension page we accept. In development any extension
 * is allowed, so a freshly loaded unpacked build works without first copying
 * its id into `EXTENSION_ORIGINS`. In production only the listed ids pass —
 * otherwise any installed extension could drive the API as the signed-in user.
 */
export function isExtensionOrigin(origin: string, isProduction: boolean) {
  if (!origin.startsWith("chrome-extension://")) return false;
  if (!isProduction) return true;
  return (EXTENSION_ORIGINS as readonly string[]).includes(origin);
}

/**
 * Origins allowed through CORS and trusted by Better Auth. Add every deployed
 * URL here — the *.workers.dev URL and any custom domain — or the SPA's
 * credentialed requests are rejected in that environment.
 */
export const ALLOWED_ORIGINS = [
  "http://localhost:3001", // web dev (vite --port=3001)
  "http://localhost:3002", // server dev
  "https://moss.sahil.id", // production
  ...EXTENSION_ORIGINS,
] as const;
