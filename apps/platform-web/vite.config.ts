import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";

import { createDevServerOptions } from "../../tools/vite/dev-server.mts";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],

  /*
   * Production URL:
   *
   * /
   */
  base: "/",

  server: createDevServerOptions({
    app: "platform",
    port: 5173,
    mode,
  }),
}));
