import {
  MemoryRouter,
} from "react-router-dom";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  buildNavigation,
} from "../../features/build-navigation";

import {
  RESTAURANT_FEATURES,
} from "../../features/feature-registry";

import {
  RestaurantSidebar,
} from "./RestaurantSidebar";

/*
 * Owner: every screen of the registry.
 */
const ownerNavigation =
  buildNavigation(
    RESTAURANT_FEATURES,
    new Set(
      RESTAURANT_FEATURES.flatMap(
        (feature) =>
          feature.permission
            ? [feature.permission]
            : [],
      ),
    ),
  );

/*
 * Branch manager: branches only, no POS.
 */
const branchManagerNavigation =
  buildNavigation(
    RESTAURANT_FEATURES,
    new Set([
      "org.branch.view",
    ]),
  );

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
          "/security/users",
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
      ownerNavigation,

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
 * Permission-filtered navigation:
 * Home + Organization › Branches only.
 */
export const BranchManager:
  Story = {
    args: {
      navigation:
        branchManagerNavigation,
    },
  };
