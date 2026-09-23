import {
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  RestaurantAppShell,
} from "./RestaurantAppShell";

function DemoPage() {
  return (
    <div
      className="
        rounded-card

        border
        border-border

        bg-surface

        p-6
      "
    >
      <h1
        className="
          type-page-title
          font-semibold
          text-fg
        "
      >
        Restaurant Dashboard
      </h1>

      <p
        className="
          mt-2
          type-body
          text-fg-secondary
        "
      >
        Main application content.
      </p>
    </div>
  );
}

const allPermissions =
  new Set<string>([
    "dashboard.view",
    "pos.access",

    "operations.view",
    "orders.view",
    "tables.view",
    "reservations.view",
    "kitchen.view",

    "menu.view",
    "menu.categories.view",
    "menu.items.view",
    "menu.modifiers.view",
    "menu.pricing.view",

    "inventory.view",
    "inventory.stock.view",
    "inventory.warehouses.view",
    "inventory.transfers.view",
    "inventory.stockCount.view",
    "purchasing.view",
    "suppliers.view",

    "sales.view",
    "customers.view",
    "promotions.view",
    "delivery.view",
    "loyalty.view",

    "finance.view",
    "accounting.view",
    "tax.view",
    "eInvoicing.view",
    "banking.view",

    "people.view",
    "employees.view",
    "attendance.view",
    "payroll.view",
    "shifts.view",

    "reports.view",

    "administration.view",
    "organization.view",
    "branches.view",
    "users.view",
    "roles.view",
    "permissions.view",
    "devices.view",
    "settings.view",
  ]);

function ShellStory() {
  const router =
    createMemoryRouter([
      {
        path: "/",
        element: (
          <RestaurantAppShell
  permissions={
    allPermissions
  }

  breadcrumbs={[
    {
      labelKey:
        "navigation.dashboard",
    },
  ]}

  branches={[
    {
      id: "main",
      name:
        "Main Branch",
    },
  ]}

  branchId="main"

  onBranchChange={() => {}}

  theme="light"

  onThemeChange={() => {}}

  languages={[
    {
      value: "en",
      label:
        "English",
    },
    {
      value: "ar",
      label:
        "العربية",
    },
    {
      value: "fr",
      label:
        "Français",
    },
  ]}

  language="en"

  onLanguageChange={() => {}}

  connectionStatus="online"

  notificationCount={
    4
  }

  user={{
    name:
      "Rama Masarweh",

    email:
      "rama@example.com",
  }}

  userMenuItems={[]}
/>
        ),

        children: [
          {
            index: true,
            element: (
              <DemoPage />
            ),
          },
        ],
      },
    ]);

  return (
    <RouterProvider
      router={router}
    />
  );
}

const meta = {
  title:
    "App Shells/Restaurant/AppShell",

  parameters: {
    layout:
      "fullscreen",
  },
} satisfies Meta;

export default meta;

type Story =
  StoryObj;

export const Default: Story = {
  render: () => (
    <ShellStory />
  ),
};