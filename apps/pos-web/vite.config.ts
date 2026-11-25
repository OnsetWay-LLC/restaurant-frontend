import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";

import { createDevServerOptions, publicOriginDefine } from "../../tools/vite/dev-server.mts";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],

  /*
   * Production URL:
   *
   * /apps/pos/
   */
  base: "/apps/pos/",

  /*
   * The address guests' phones open (the
   * receipt's "track your order" QR).
   */
  define: publicOriginDefine(mode),

  server: createDevServerOptions({
    app: "pos",
    port: 5175,
    mode,
  }),
}));
