import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";

import { createDevServerOptions, publicOriginDefine } from "../../tools/vite/dev-server.mts";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],

  /*
   * Production URL:
   *
   * /apps/restaurant/
   */
  base: "/apps/restaurant/",

  /*
   * Guest links (QR codes) use the LAN address
   * a phone can open — .env.local.
   */
  define: publicOriginDefine(mode),

  server: createDevServerOptions({
    app: "restaurant",
    port: 5174,
    mode,
  }),
}));
