export const API_URL = (() => {
  if (import.meta.env.DEV && import.meta.env.VITE_SERVER_URL) {
    return import.meta.env.VITE_SERVER_URL;
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "http://localhost:3002";
})();

export const MASTRA_API_PREFIX = "/api/agent";

export const MOSS_AGENT_ID = "moss";
