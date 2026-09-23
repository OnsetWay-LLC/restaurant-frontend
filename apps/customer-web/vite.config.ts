import { defineConfig } from "vite";

import react from "@vitejs/plugin-react";

import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const gatewayMode = mode === "gateway";

  return {
    plugins: [react(), tailwindcss()],

    /*
     * Production URL:
     *
     * /apps/restaurant/
     */
    base: "/apps/customer/",

    server: {
      host: "0.0.0.0",

      port: 5177,

      strictPort: true,

      /*
       * Direct development:
       *
       * localhost:5177/api/*
       *        ↓
       * Backend
       */
      proxy: {
        "/api": {
          target: "http://192.168.1.226:3000",

          changeOrigin: true,
        },
      },

      /*
       * Integration mode through:
       *
       * http://192.168.1.226:8080
       */
      ...(gatewayMode
        ? {
            ws: {
              host: "192.168.1.246",

              clientPort: 8080,

              path: "/__vite_ws/customer",
            },
          }
        : {}),
    },
  };
});
