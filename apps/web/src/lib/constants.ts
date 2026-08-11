export const BULK_CHUNK_SIZE = 500;

export const API_URL = (() => {
  if (import.meta.env.DEV && import.meta.env.VITE_SERVER_URL) {
    return import.meta.env.VITE_SERVER_URL;
  }

  if (typeof window !== "undefined") {
    return window.location.origin;
  }

  return "http://localhost:3002";
})();
