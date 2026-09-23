import {
  defineConfig,
} from "vite";

import react from
  "@vitejs/plugin-react";

import tailwindcss from
  "@tailwindcss/vite";

export default defineConfig(
  ({
    mode,
  }) => {
    const gatewayMode =
      mode ===
      "gateway";

    return {
      plugins: [
        react(),
        tailwindcss(),
      ],

      base:
        "/",

      server: {
        host:
          "0.0.0.0",

        port:
          5173,

        strictPort:
          true,

        proxy: {
          "/api": {
            target:
              "http://192.168.1.226:3000",

            changeOrigin:
              true,
          },
        },

        ...(gatewayMode
          ? {
              ws: {
                host:
                  "192.168.1.246",

                clientPort:
                  8080,

                path:
                  "/__vite_ws/platform",
              },
            }
          : {}),
      },
    };
  },
);