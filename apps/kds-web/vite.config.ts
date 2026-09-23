import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";

import { createDevServerOptions } from "../../tools/vite/dev-server.mts";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],

  /*
   * Production URL:
   *
   * /apps/kds/
   */
  base: "/apps/kds/",

  server: createDevServerOptions({
    app: "kds",
    port: 5176,
    mode,
  }),
}));
