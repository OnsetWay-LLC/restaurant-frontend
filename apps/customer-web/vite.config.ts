import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";

import { createDevServerOptions, publicOriginDefine } from "../../tools/vite/dev-server.mts";

export default defineConfig(({ mode }) => ({
  plugins: [react(), tailwindcss()],

  /*
   * Production URL:
   *
   * /apps/customer/
   */
  base: "/apps/customer/",

  server: createDevServerOptions({
    app: "customer",
    port: 5177,
    mode,
  }),

  /*
   * The address guests' phones open (the kiosk's
   * tracker QR): ONSETWAY_DEV_PUBLIC_ORIGIN.
   */
  define: publicOriginDefine(mode),
}));
