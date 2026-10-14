import {
  createMemoryRouter,
  RouterProvider,
} from "react-router-dom";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  NotificationBell,
} from "@onsetway/ui";

import {
  RestaurantAppShell,
} from "./RestaurantAppShell";

import {
  buildNavigation,
} from "../features/build-navigation";

import {
  RESTAURANT_FEATURES,
} from "../features/feature-registry";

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

function ShellStory() {
  const router =
    createMemoryRouter([
      {
        path: "/",
        element: (
          <RestaurantAppShell
  navigation={
    ownerNavigation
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


  notifications={
    <NotificationBell
      count={4}
      label="Notifications, 4 unread"
    />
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