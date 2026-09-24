import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  ErrorPage,
} from "./components/ErrorPage";

import {
  FullPageLoader,
} from "./components/FullPageLoader";

/*
 * Every unified error page, for design / UX
 * review. Use the toolbar to switch theme
 * (light/dark) and language (incl. Arabic
 * RTL).
 */
const meta = {
  title:
    "Error Pages/ErrorPage",

  component:
    ErrorPage,

  parameters: {
    layout:
      "fullscreen",
  },

  tags: [
    "autodocs",
  ],

  args: {
    kind:
      "notFound",

    productLabel:
      "Restaurant",

    homeHref:
      "/apps/restaurant/",

    onRetry: () => {},

    onSignOut: () => {},
  },

  argTypes: {
    kind: {
      control:
        "select",

      options: [
        "notFound",
        "forbidden",
        "noAppAccess",
        "serverError",
        "serviceUnavailable",
        "offline",
      ],
    },
  },
} satisfies Meta<typeof ErrorPage>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const NotFound: Story = {};

export const Forbidden: Story = {
  args: {
    kind: "forbidden",
  },
};

export const NoAppAccess: Story = {
  args: {
    kind: "noAppAccess",
  },
};

export const ServerError: Story = {
  args: {
    kind: "serverError",
    reference: "INTERNAL_SERVER_ERROR",
  },
};

export const ServiceUnavailable: Story = {
  args: {
    kind: "serviceUnavailable",
    reference: "HTTP_503",
  },
};

export const Offline: Story = {
  args: {
    kind: "offline",
  },
};

export const Loading: Story = {
  render: () => (
    <FullPageLoader
      productLabel="Restaurant"
    />
  ),
};
