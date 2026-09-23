import {
  BadgeDollarSign,
  BarChart3,
  Boxes,
  ClipboardList,
  LayoutDashboard,
  Monitor,
  Settings,
  ShoppingCart,
  Users,
  UtensilsCrossed,
} from "lucide-react";

import type {
  NavigationItem,
} from "./navigation.types";

export const restaurantNavigation:
  NavigationItem[] = [
    {
      key: "dashboard",
      labelKey:
        "navigation.dashboard",
      icon:
        LayoutDashboard,
      path: "/",
      permission:
        "dashboard.view",
    },

    {
      key: "open-pos",
      labelKey:
        "navigation.openPos",
      icon:
        Monitor,
      path: "/pos",
      permission:
        "pos.access",
      external: true,
    },

    {
      key: "operations",
      labelKey:
        "navigation.operations",
      icon:
        ClipboardList,
      permission:
        "operations.view",
      children: [
        {
          key: "orders",
          labelKey:
            "navigation.orders",
          path:
            "/operations/orders",
          permission:
            "orders.view",
        },

        {
          key: "tables",
          labelKey:
            "navigation.tables",
          path:
            "/operations/tables",
          permission:
            "tables.view",
        },

        {
          key:
            "reservations",
          labelKey:
            "navigation.reservations",
          path:
            "/operations/reservations",
          permission:
            "reservations.view",
        },

        {
          key: "kitchen",
          labelKey:
            "navigation.kitchen",
          path:
            "/operations/kitchen",
          permission:
            "kitchen.view",
        },
      ],
    },

    {
      key: "menu",
      labelKey:
        "navigation.menu",
      icon:
        UtensilsCrossed,
      permission:
        "menu.view",
      children: [
        {
          key:
            "categories",
          labelKey:
            "navigation.categories",
          path:
            "/menu/categories",
          permission:
            "menu.categories.view",
        },

        {
          key: "items",
          labelKey:
            "navigation.items",
          path:
            "/menu/items",
          permission:
            "menu.items.view",
        },

        {
          key:
            "modifiers",
          labelKey:
            "navigation.modifiers",
          path:
            "/menu/modifiers",
          permission:
            "menu.modifiers.view",
        },

        {
          key:
            "pricing",
          labelKey:
            "navigation.pricing",
          path:
            "/menu/pricing",
          permission:
            "menu.pricing.view",
        },
      ],
    },

    {
      key: "inventory",
      labelKey:
        "navigation.inventory",
      icon:
        Boxes,
      permission:
        "inventory.view",
      children: [
        {
          key: "stock",
          labelKey:
            "navigation.stock",
          path:
            "/inventory/stock",
          permission:
            "inventory.stock.view",
        },

        {
          key:
            "warehouses",
          labelKey:
            "navigation.warehouses",
          path:
            "/inventory/warehouses",
          permission:
            "inventory.warehouses.view",
        },

        {
          key:
            "transfers",
          labelKey:
            "navigation.transfers",
          path:
            "/inventory/transfers",
          permission:
            "inventory.transfers.view",
        },

        {
          key:
            "stock-count",
          labelKey:
            "navigation.stockCount",
          path:
            "/inventory/stock-count",
          permission:
            "inventory.stockCount.view",
        },

        {
          key:
            "purchasing",
          labelKey:
            "navigation.purchasing",
          path:
            "/inventory/purchasing",
          permission:
            "purchasing.view",
        },

        {
          key:
            "suppliers",
          labelKey:
            "navigation.suppliers",
          path:
            "/inventory/suppliers",
          permission:
            "suppliers.view",
        },
      ],
    },

    {
      key:
        "sales-customers",
      labelKey:
        "navigation.salesCustomers",
      icon:
        ShoppingCart,
      permission:
        "sales.view",
      children: [
        {
          key:
            "customers",
          labelKey:
            "navigation.customers",
          path:
            "/sales/customers",
          permission:
            "customers.view",
        },

        {
          key:
            "promotions",
          labelKey:
            "navigation.promotions",
          path:
            "/sales/promotions",
          permission:
            "promotions.view",
        },

        {
          key:
            "delivery",
          labelKey:
            "navigation.delivery",
          path:
            "/sales/delivery",
          permission:
            "delivery.view",
        },

        {
          key:
            "loyalty",
          labelKey:
            "navigation.loyalty",
          path:
            "/sales/loyalty",
          permission:
            "loyalty.view",
        },
      ],
    },

    {
      key: "finance",
      labelKey:
        "navigation.finance",
      icon:
        BadgeDollarSign,
      permission:
        "finance.view",
      children: [
        {
          key:
            "accounting",
          labelKey:
            "navigation.accounting",
          path:
            "/finance/accounting",
          permission:
            "accounting.view",
        },

        {
          key: "tax",
          labelKey:
            "navigation.tax",
          path:
            "/finance/tax",
          permission:
            "tax.view",
        },

        {
          key:
            "e-invoicing",
          labelKey:
            "navigation.eInvoicing",
          path:
            "/finance/e-invoicing",
          permission:
            "eInvoicing.view",
        },

        {
          key:
            "banking",
          labelKey:
            "navigation.banking",
          path:
            "/finance/banking",
          permission:
            "banking.view",
        },
      ],
    },

    {
      key: "people",
      labelKey:
        "navigation.people",
      icon:
        Users,
      permission:
        "people.view",
      children: [
        {
          key:
            "employees",
          labelKey:
            "navigation.employees",
          path:
            "/people/employees",
          permission:
            "employees.view",
        },

        {
          key:
            "attendance",
          labelKey:
            "navigation.attendance",
          path:
            "/people/attendance",
          permission:
            "attendance.view",
        },

        {
          key:
            "payroll",
          labelKey:
            "navigation.payroll",
          path:
            "/people/payroll",
          permission:
            "payroll.view",
        },

        {
          key:
            "shifts",
          labelKey:
            "navigation.shifts",
          path:
            "/people/shifts",
          permission:
            "shifts.view",
        },
      ],
    },

    {
      key: "reports",
      labelKey:
        "navigation.reports",
      icon:
        BarChart3,
      path:
        "/reports",
      permission:
        "reports.view",
    },

    {
      key:
        "administration",
      labelKey:
        "navigation.administration",
      icon:
        Settings,
      permission:
        "administration.view",
      children: [
        {
          key:
            "organization",
          labelKey:
            "navigation.organization",
          path:
            "/administration/organization",
          permission:
            "organization.view",
        },

        {
          key:
            "branches",
          labelKey:
            "navigation.branches",
          path:
            "/administration/branches",
          permission:
            "branches.view",
        },

        {
          key: "users",
          labelKey:
            "navigation.users",
          path:
            "/administration/users",
          permission:
            "users.view",
        },

        {
          key: "roles",
          labelKey:
            "navigation.roles",
          path:
            "/administration/roles",
          permission:
            "roles.view",
        },

        {
          key:
            "permissions",
          labelKey:
            "navigation.permissions",
          path:
            "/administration/permissions",
          permission:
            "permissions.view",
        },

        {
          key:
            "devices",
          labelKey:
            "navigation.devices",
          path:
            "/administration/devices",
          permission:
            "devices.view",
        },

        {
          key:
            "settings",
          labelKey:
            "navigation.settings",
          path:
            "/administration/settings",
          permission:
            "settings.view",
        },
      ],
    },
  ];