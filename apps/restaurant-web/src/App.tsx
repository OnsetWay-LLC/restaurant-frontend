import {
  QueryClientProvider,
} from "@tanstack/react-query";

import {
  RouterProvider,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Toaster,
} from "@onsetway/ui";

import {
  queryClient,
} from "./app/lib/query-client";

import {
  restaurantRouter,
} from "./app/router";

export default function App() {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  return (
    <QueryClientProvider
      client={
        queryClient
      }
    >
      <RouterProvider
        router={
          restaurantRouter
        }
      />

      {/* toast.success(...) anywhere in the app */}
      <Toaster
        closeLabel={t(
          "overlay.dismissNotification",
        )}
      />
    </QueryClientProvider>
  );
}
