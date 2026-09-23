import {
  createBrowserRouter,
} from "react-router-dom";

import {
  RestaurantShellRoute,
} from "./RestaurantShellRoute";

import {
  RoutePlaceholderPage,
} from "./RoutePlaceholderPage";



import {
  ForbiddenPage,
  NotFoundPage,
  OfflinePage,
  RouteErrorPage,
  ServerErrorPage,
  ServiceUnavailablePage,
} from "@onsetway/error-pages";

/*
 * ==========================================
 * RESTAURANT APP ERROR PAGE CONFIG
 * ==========================================
 *
 * هاي القيم خاصة بـrestaurant-web.
 *
 * الـError Pages نفسها موجودة داخل:
 *
 * @onsetway/error-pages
 *
 * لكن كل App بتقرر:
 *
 * - productLabel
 * - homePath
 *
 * لاحقًا:
 *
 * POS ممكن يكون:
 * productLabel="Restaurant POS"
 *
 * KDS ممكن يكون:
 * productLabel="Restaurant KDS"
 */
const ERROR_PAGE_PRODUCT_LABEL =
  "Restaurant";

const ERROR_PAGE_HOME_PATH =
  "/apps/restaurant";
export const restaurantRouter =
  createBrowserRouter([
    /*
     * ==========================================
     * GLOBAL ROUTE ERROR BOUNDARY
     * ==========================================
     *
     * هاي Route ما إلها path.
     *
     * وظيفتها فقط تحتوي كل Routes التطبيق
     * وتكون Error Boundary مشتركة إلهم.
     *
     * إذا صار Error داخل:
     *
     * Login
     * Forgot Password
     * Reset Password
     * MFA
     * Restaurant Shell
     * أي Child Route
     *
     * React Router رح يرسل الخطأ إلى:
     *
     * RouteErrorPage
     *
     * ومنها:
     *
     * 403 → ForbiddenPage
     * 404 → NotFoundPage
     * 503 → ServiceUnavailablePage
     * other → ServerErrorPage
     */
    {
      errorElement: (
        <RouteErrorPage
          homePath={
            ERROR_PAGE_HOME_PATH
          }
          productLabel={
            ERROR_PAGE_PRODUCT_LABEL
          }
        />
      ),

      children: [
       
  
        /*
         * ==========================================
         * TEMPORARY ERROR PAGE PREVIEW ROUTES
         * ==========================================
         *
         * هدول فقط عشان نشوف ونختبر
         * صفحات الأخطاء خلال التطوير.
         *
         * لاحقًا قبل Production النهائي
         * ممكن نحذفهم.
         */

        /*
         * 404 Preview
         *
         * URL:
         * /__preview/errors/404
         */
        {
          path:
            "/__preview/errors/404",

          element: (
            <NotFoundPage
              homePath={
                ERROR_PAGE_HOME_PATH
              }
              productLabel={
                ERROR_PAGE_PRODUCT_LABEL
              }
            />
          ),
        },

        /*
         * 403 Preview
         *
         * URL:
         * /__preview/errors/403
         */
        {
          path:
            "/__preview/errors/403",

          element: (
            <ForbiddenPage
              homePath={
                ERROR_PAGE_HOME_PATH
              }
              productLabel={
                ERROR_PAGE_PRODUCT_LABEL
              }
            />
          ),
        },

        /*
         * 500 Preview
         *
         * URL:
         * /__preview/errors/500
         */
        {
          path:
            "/__preview/errors/500",

          element: (
            <ServerErrorPage
              productLabel={
                ERROR_PAGE_PRODUCT_LABEL
              }
            />
          ),
        },

        /*
         * 503 Preview
         *
         * URL:
         * /__preview/errors/503
         */
        {
          path:
            "/__preview/errors/503",

          element: (
            <ServiceUnavailablePage
              productLabel={
                ERROR_PAGE_PRODUCT_LABEL
              }
            />
          ),
        },

        /*
         * Offline Preview
         *
         * URL:
         * /__preview/errors/offline
         */
        {
          path:
            "/__preview/errors/offline",

          element: (
            <OfflinePage
              productLabel={
                ERROR_PAGE_PRODUCT_LABEL
              }
            />
          ),
        },

        /*
         * ==========================================
         * RESTAURANT APPLICATION
         * ==========================================
         *
         * كل Routes الموجودة هون تظهر داخل:
         *
         * RestaurantAppShell
         *
         * يعني:
         *
         * Sidebar
         * Header
         * Breadcrumbs
         * Outlet
         *
         * لاحقًا هاي Route نفسها رح نحميها
         * بـ RequireAuth.
         */
        {
          path:
            "/",

          element: (
            <RestaurantShellRoute />
          ),

          children: [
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
              homePath={
                ERROR_PAGE_HOME_PATH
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