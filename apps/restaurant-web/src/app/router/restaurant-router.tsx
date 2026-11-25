import {
  PublicRfqPage,
} from "../features/purchasing/docs/PublicRfqPage";

import {
  createBrowserRouter,
  type RouteObject,
} from "react-router-dom";

import {
  NotFoundPage,
  RouteErrorPage,
} from "@onsetway/error-pages";

import {
  HOME_BREADCRUMB,
  buildFeatureRoutes,
} from "../features/build-routes";

import {
  RESTAURANT_FEATURES,
} from "../features/feature-registry";

import {
  HomePage,
} from "../features/home/HomePage";

import type {
  RestaurantRouteHandle,
} from "./route.types";

import {
  AccessPreviewPage,
} from "./AccessPreviewPage";

import {
  KitPreviewPage,
} from "./KitPreviewPage";

import {
  ErrorPreviewPage,
} from "./ErrorPreviewPage";

import {
  RestaurantAccessBoundary,
} from "./RestaurantAccessBoundary";

import {
  RestaurantShellRoute,
} from "./RestaurantShellRoute";

/*
 * ==========================================
 * RESTAURANT ERROR PAGE CONFIG
 * ==========================================
 *
 * homeHref is an absolute document path
 * (the unified pages use plain links), so it
 * includes the /apps/restaurant/ base.
 */
import {
  ERROR_PAGE_HOME_HREF,
  ERROR_PAGE_PRODUCT_LABEL,
} from "./error-page-config";

/*
 * Dev-only tools (not in production builds):
 *
 * /__preview/errors/<kind>   full-page errors
 * /__preview/access          what the current
 *                            user can do
 * /__preview/kit             page templates
 *                            with sample data
 */
const errorPreviewRoutes: RouteObject[] =
  import.meta.env.DEV
    ? [
        {
          path: "/__preview/errors/:kind",
          element: <ErrorPreviewPage />,
        },
      ]
    : [];

const accessPreviewRoutes: RouteObject[] =
  import.meta.env.DEV
    ? [
        {
          path: "__preview/access",
          element: <AccessPreviewPage />,
        },
        {
          path: "__preview/kit",
          element: <KitPreviewPage />,
        },
      ]
    : [];

const homeHandle: RestaurantRouteHandle = {
  breadcrumbs: [
    {
      labelKey:
        HOME_BREADCRUMB.labelKey,
    },
  ],
};

/*
 * ==========================================
 * RESTAURANT ROUTES
 * ==========================================
 *
 * Every screen comes from the feature
 * registry (features/feature-registry.tsx):
 * one entry = sidebar item + guarded route +
 * breadcrumb + home card.
 *
 * Anything else → the unified 404.
 */
export const restaurantRouter =
  createBrowserRouter(
    [
      /*
       * A supplier's reply to a quotation
       * request: no sign-in, the token is the
       * key (PUR v1.1 §5.12).
       */
      {
        path: "/rfq-responses/:token",
        element: <PublicRfqPage />,
      },
      /*
       * Same page under the API's path name
       * (/public/rfq-responses/:token), so an
       * email link built from either form opens.
       */
      {
        path: "/public/rfq-responses/:token",
        element: <PublicRfqPage />,
      },
      {
        /*
         * Anything thrown below renders the
         * matching unified error page.
         */
        errorElement: (
          <RouteErrorPage
            homeHref={
              ERROR_PAGE_HOME_HREF
            }
            productLabel={
              ERROR_PAGE_PRODUCT_LABEL
            }
          />
        ),

        children: [
          ...errorPreviewRoutes,

          {
            path: "/",

            /*
             * Signed in → access profile →
             * Restaurant app access → branch +
             * permission scope → shell.
             */
            element: (
              <RestaurantAccessBoundary>
                <RestaurantShellRoute />
              </RestaurantAccessBoundary>
            ),

            children: [
              {
                index: true,
                handle: homeHandle,
                element: <HomePage />,
              },

              ...buildFeatureRoutes(
                RESTAURANT_FEATURES,
              ),

              ...accessPreviewRoutes,
            ],
          },

          {
            path: "*",

            element: (
              <NotFoundPage
                homeHref={
                  ERROR_PAGE_HOME_HREF
                }
                productLabel={
                  ERROR_PAGE_PRODUCT_LABEL
                }
              />
            ),
          },
        ],
      },
    ],
    {
      basename:
        "/apps/restaurant",
    },
  );
