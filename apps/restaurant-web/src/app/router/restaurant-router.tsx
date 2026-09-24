import {
  createBrowserRouter,
} from "react-router-dom";

import {
  NotFoundPage,
  RouteErrorPage,
} from "@onsetway/error-pages";

import {
  RestaurantAccessBoundary,
} from "./RestaurantAccessBoundary";

import {
  RestaurantShellRoute,
} from "./RestaurantShellRoute";

import {
  RoutePlaceholderPage,
} from "./RoutePlaceholderPage";

import {
  ErrorPreviewPage,
} from "./ErrorPreviewPage";

import {
  AccessPreviewPage,
} from "./AccessPreviewPage";

/*
 * ==========================================
 * RESTAURANT ERROR PAGE CONFIG
 * ==========================================
 *
 * The unified error pages come from
 * @onsetway/error-pages. Each app only
 * supplies its product label and home.
 *
 * homeHref is an absolute document path
 * (the pages use plain links), so it must
 * include the /apps/restaurant/ base.
 */
import {
  ERROR_PAGE_HOME_HREF,
  ERROR_PAGE_PRODUCT_LABEL,
} from "./error-page-config";

/*
 * Dev-only: /__preview/errors/<kind>
 * (not registered in production builds).
 */
const errorPreviewRoutes =
  import.meta.env.DEV
    ? [
        {
          path:
            "/__preview/errors/:kind",

          element: (
            <ErrorPreviewPage />
          ),
        },
      ]
    : [];

/*
 * Dev-only, inside the app shell:
 * /__preview/access
 */
const accessPreviewRoutes =
  import.meta.env.DEV
    ? [
        {
          path:
            "__preview/access",

          element: (
            <AccessPreviewPage />
          ),
        },
      ]
    : [];

export const restaurantRouter =
  createBrowserRouter([
    /*
     * ==========================================
     * GLOBAL ROUTE ERROR BOUNDARY
     * ==========================================
     *
     * Anything thrown by a route below renders
     * the matching unified error page
     * (404 / 403 / 503 / 500 / offline).
     */
    {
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

        /*
         * ==========================================
         * RESTAURANT APPLICATION
         * ==========================================
         *
         * Signed-in users with access to the
         * Restaurant app only
         * (RestaurantAccessBoundary).
         *
         * Every route below renders inside the
         * RestaurantAppShell (sidebar, header,
         * breadcrumbs, outlet).
         */
        {
          path:
            "/",

          element: (
            <RestaurantAccessBoundary>
              <RestaurantShellRoute />
            </RestaurantAccessBoundary>
          ),

          children: [
            ...accessPreviewRoutes,

            /*
             * ==========================================
             * DASHBOARD
             * ==========================================
             *
             * URL:
             * /
             */
            {
              index: true,

              element: (
                <RoutePlaceholderPage
                  titleKey="navigation.dashboard"
                />
              ),

              handle: {
                breadcrumbKey:
                  "navigation.dashboard",
              },
            },

            /*
             * ==========================================
             * OPERATIONS
             * ==========================================
             */
            {
              path:
                "operations",

              handle: {
                breadcrumbKey:
                  "navigation.operations",
              },

              children: [
                /*
                 * Orders
                 *
                 * URL:
                 * /operations/orders
                 */
                {
                  path:
                    "orders",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.orders"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.orders",
                  },
                },

                /*
                 * Tables
                 *
                 * URL:
                 * /operations/tables
                 */
                {
                  path:
                    "tables",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.tables"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.tables",
                  },
                },

                /*
                 * Reservations
                 *
                 * URL:
                 * /operations/reservations
                 */
                {
                  path:
                    "reservations",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.reservations"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.reservations",
                  },
                },

                /*
                 * Kitchen
                 *
                 * URL:
                 * /operations/kitchen
                 */
                {
                  path:
                    "kitchen",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.kitchen"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.kitchen",
                  },
                },
              ],
            },

            /*
             * ==========================================
             * MENU
             * ==========================================
             */
            {
              path:
                "menu",

              handle: {
                breadcrumbKey:
                  "navigation.menu",
              },

              children: [
                /*
                 * Categories
                 *
                 * URL:
                 * /menu/categories
                 */
                {
                  path:
                    "categories",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.categories"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.categories",
                  },
                },

                /*
                 * Items
                 *
                 * URL:
                 * /menu/items
                 */
                {
                  path:
                    "items",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.items"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.items",
                  },
                },

                /*
                 * Modifiers
                 *
                 * URL:
                 * /menu/modifiers
                 */
                {
                  path:
                    "modifiers",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.modifiers"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.modifiers",
                  },
                },

                /*
                 * Pricing
                 *
                 * URL:
                 * /menu/pricing
                 */
                {
                  path:
                    "pricing",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.pricing"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.pricing",
                  },
                },
              ],
            },

            /*
             * ==========================================
             * INVENTORY
             * ==========================================
             */
            {
              path:
                "inventory",

              handle: {
                breadcrumbKey:
                  "navigation.inventory",
              },

              children: [
                /*
                 * Stock
                 *
                 * URL:
                 * /inventory/stock
                 */
                {
                  path:
                    "stock",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.stock"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.stock",
                  },
                },

                /*
                 * Warehouses
                 *
                 * URL:
                 * /inventory/warehouses
                 */
                {
                  path:
                    "warehouses",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.warehouses"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.warehouses",
                  },
                },

                /*
                 * Transfers
                 *
                 * URL:
                 * /inventory/transfers
                 */
                {
                  path:
                    "transfers",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.transfers"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.transfers",
                  },
                },

                /*
                 * Stock Count
                 *
                 * URL:
                 * /inventory/stock-count
                 */
                {
                  path:
                    "stock-count",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.stockCount"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.stockCount",
                  },
                },

                /*
                 * Purchasing
                 *
                 * URL:
                 * /inventory/purchasing
                 */
                {
                  path:
                    "purchasing",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.purchasing"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.purchasing",
                  },
                },

                /*
                 * Suppliers
                 *
                 * URL:
                 * /inventory/suppliers
                 */
                {
                  path:
                    "suppliers",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.suppliers"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.suppliers",
                  },
                },
              ],
            },

            /*
             * ==========================================
             * SALES & CUSTOMERS
             * ==========================================
             */
            {
              path:
                "sales",

              handle: {
                breadcrumbKey:
                  "navigation.salesCustomers",
              },

              children: [
                /*
                 * Customers
                 *
                 * URL:
                 * /sales/customers
                 */
                {
                  path:
                    "customers",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.customers"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.customers",
                  },
                },

                /*
                 * Promotions
                 *
                 * URL:
                 * /sales/promotions
                 */
                {
                  path:
                    "promotions",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.promotions"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.promotions",
                  },
                },

                /*
                 * Delivery
                 *
                 * URL:
                 * /sales/delivery
                 */
                {
                  path:
                    "delivery",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.delivery"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.delivery",
                  },
                },

                /*
                 * Loyalty
                 *
                 * URL:
                 * /sales/loyalty
                 */
                {
                  path:
                    "loyalty",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.loyalty"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.loyalty",
                  },
                },
              ],
            },

            /*
             * ==========================================
             * FINANCE
             * ==========================================
             */
            {
              path:
                "finance",

              handle: {
                breadcrumbKey:
                  "navigation.finance",
              },

              children: [
                /*
                 * Accounting
                 *
                 * URL:
                 * /finance/accounting
                 */
                {
                  path:
                    "accounting",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.accounting"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.accounting",
                  },
                },

                /*
                 * Tax
                 *
                 * URL:
                 * /finance/tax
                 */
                {
                  path:
                    "tax",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.tax"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.tax",
                  },
                },

                /*
                 * E-Invoicing
                 *
                 * URL:
                 * /finance/e-invoicing
                 */
                {
                  path:
                    "e-invoicing",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.eInvoicing"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.eInvoicing",
                  },
                },

                /*
                 * Banking
                 *
                 * URL:
                 * /finance/banking
                 */
                {
                  path:
                    "banking",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.banking"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.banking",
                  },
                },
              ],
            },

            /*
             * ==========================================
             * PEOPLE
             * ==========================================
             */
            {
              path:
                "people",

              handle: {
                breadcrumbKey:
                  "navigation.people",
              },

              children: [
                /*
                 * Employees
                 *
                 * URL:
                 * /people/employees
                 */
                {
                  path:
                    "employees",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.employees"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.employees",
                  },
                },

                /*
                 * Attendance
                 *
                 * URL:
                 * /people/attendance
                 */
                {
                  path:
                    "attendance",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.attendance"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.attendance",
                  },
                },

                /*
                 * Payroll
                 *
                 * URL:
                 * /people/payroll
                 */
                {
                  path:
                    "payroll",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.payroll"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.payroll",
                  },
                },

                /*
                 * Shifts
                 *
                 * URL:
                 * /people/shifts
                 */
                {
                  path:
                    "shifts",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.shifts"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.shifts",
                  },
                },
              ],
            },

            /*
             * ==========================================
             * REPORTS
             * ==========================================
             *
             * URL:
             * /reports
             */
            {
              path:
                "reports",

              element: (
                <RoutePlaceholderPage
                  titleKey="navigation.reports"
                />
              ),

              handle: {
                breadcrumbKey:
                  "navigation.reports",
              },
            },

            /*
             * ==========================================
             * ADMINISTRATION
             * ==========================================
             */
            {
              path:
                "administration",

              handle: {
                breadcrumbKey:
                  "navigation.administration",
              },

              children: [
                /*
                 * Organization
                 *
                 * URL:
                 * /administration/organization
                 */
                {
                  path:
                    "organization",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.organization"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.organization",
                  },
                },

                /*
                 * Branches
                 *
                 * URL:
                 * /administration/branches
                 */
                {
                  path:
                    "branches",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.branches"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.branches",
                  },
                },

                /*
                 * Users
                 *
                 * URL:
                 * /administration/users
                 */
                {
                  path:
                    "users",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.users"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.users",
                  },
                },

                /*
                 * Roles
                 *
                 * URL:
                 * /administration/roles
                 */
                {
                  path:
                    "roles",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.roles"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.roles",
                  },
                },

                /*
                 * Permissions
                 *
                 * URL:
                 * /administration/permissions
                 */
                {
                  path:
                    "permissions",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.permissions"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.permissions",
                  },
                },

                /*
                 * Devices
                 *
                 * URL:
                 * /administration/devices
                 */
                {
                  path:
                    "devices",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.devices"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.devices",
                  },
                },

                /*
                 * Settings
                 *
                 * URL:
                 * /administration/settings
                 */
                {
                  path:
                    "settings",

                  element: (
                    <RoutePlaceholderPage
                      titleKey="navigation.settings"
                    />
                  ),

                  handle: {
                    breadcrumbKey:
                      "navigation.settings",
                  },
                },
              ],
            },
          ],
        },

        /*
         * ==========================================
         * GLOBAL 404 CATCH-ALL
         * ==========================================
         *
         * لازم تكون آخر Route.
         *
         * مثال:
         *
         * /abc
         * /does-not-exist
         * /whatever/123
         *
         * إذا ما تطابقت مع أي Route فوق:
         *
         * → NotFoundPage
         */
        {
          path:
            "*",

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
  ],  {
     
    basename:
        "/apps/restaurant",
    }
  );