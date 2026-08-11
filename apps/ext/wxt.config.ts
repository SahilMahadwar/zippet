import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "wxt";

// See https://wxt.dev/api/config.html
export default defineConfig({
  modules: ["@wxt-dev/module-react"],

  vite: () => ({
    plugins: [tailwindcss()],
  }),

  webExt: {
    // The sign-in hand-off opens the SPA, so start there.
    startUrls: ["http://localhost:3001"],
    chromiumArgs: ["--user-data-dir=./.wxt/chrome-data"],
  },

  manifest: {
    name: "Moss",
    // Extension pages fetch the API cross-origin. Without these the side
    // panel's requests to /api/rpc and /api/auth are blocked before they
    // are sent — the session cookie also rides on them.
    host_permissions: ["http://localhost:3002/*", "https://moss.sahil.id/*"],
    permissions: ["sidePanel", "storage", "tabs"],
    action: {
      default_title: "Open Moss",
    },
    commands: {
      "save-page": {
        suggested_key: { default: "Ctrl+Shift+S", mac: "Command+Shift+S" },
        description: "Save the current page to Moss",
      },
    },
  },
});
