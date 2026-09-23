import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Avatar,
} from "./Avatar";

const meta = {
  title:
    "UI Primitives/Avatar",

  component:
    Avatar,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    name:
      "Onsetway User",
  },
} satisfies Meta<typeof Avatar>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Initials: Story = {};

export const Small: Story = {
  args: {
    size: "sm",
  },
};

export const Medium: Story = {
  args: {
    size: "md",
  },
};

export const Large: Story = {
  args: {
    size: "lg",
  },
};

export const Touch: Story = {
  args: {
    size: "touch",
  },
};

export const ArabicName: Story = {
  globals: {
    locale: "ar",
  },

  args: {
    name:
      "راما المساروة",
  },
};

export const BrokenImageFallback: Story = {
  args: {
    name:
      "Rama Masarweh",

    src:
      "/this-image-does-not-exist.jpg",
  },
};