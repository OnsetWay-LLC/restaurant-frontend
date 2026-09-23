import {
  MemoryRouter,
} from "react-router-dom";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  filterNavigationByPermissions,
  restaurantNavigation,
} from "../navigation";

import {
  RestaurantSidebar,
} from "./RestaurantSidebar";

/*
 * صلاحيات مثال Accountant.
 *
 * مهم:
 * Finance parent permission لازم تكون موجودة
 * بالإضافة لصلاحيات children.
 */
const accountantPermissions =
  new Set<string>([
    "dashboard.view",

    "finance.view",
    "accounting.view",
    "tax.view",
    "eInvoicing.view",
    "banking.view",

    "reports.view",
  ]);

const meta = {
  title:
    "App Shells/Restaurant/Sidebar",

  component:
    RestaurantSidebar,

  parameters: {
    layout:
      "fullscreen",
  },

  tags: [
    "autodocs",
  ],

  decorators: [
    (Story) => (
      <MemoryRouter
        initialEntries={[
          "/inventory/stock",
        ]}
      >
        <div
          className="
            h-screen
            bg-app-bg
          "
        >
          <Story />
        </div>
      </MemoryRouter>
    ),
  ],

  args: {
    navigation:
      restaurantNavigation,

    collapsed:
      false,

    onToggle:
      () => {},

    onNavigate:
      () => {},
  },
} satisfies Meta<
  typeof RestaurantSidebar
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

/*
 * Full sidebar - expanded.
 */
export const Expanded: Story = {};

/*
 * Desktop collapsed mode - 76px.
 */
export const Collapsed: Story = {
  args: {
    collapsed:
      true,
  },
};

/*
 * RTL test.
 */
export const RTLArabic: Story = {
  globals: {
    locale:
      "ar",
  },
};

/*
 * Permission-filtered navigation.
 *
 * Accountant should only see:
 *
 * Dashboard
 * Finance
 *   Accounting
 *   Tax
 *   E-Invoicing
 *   Banking
 * Reports
 */
export const AccountantPermissions:
  Story = {
    args: {
      navigation:
        filterNavigationByPermissions(
          restaurantNavigation,
          accountantPermissions,
        ),
    },
  };