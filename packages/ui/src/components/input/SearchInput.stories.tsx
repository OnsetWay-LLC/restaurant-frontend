import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  SearchInput,
} from "./SearchInput";

const meta = {
  title:
    "UI Primitives/SearchInput",

  component:
    SearchInput,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  decorators: [
    (Story) => (
      <div className="w-96">
        <Story />
      </div>
    ),
  ],

  args: {
    placeholder:
      "Search...",
    "aria-label":
      "Search",
  },
} satisfies Meta<typeof SearchInput>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Default: Story = {};

export const Filled: Story = {
  args: {
    defaultValue:
      "Chicken",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};

export const Invalid: Story = {
  args: {
    isInvalid: true,
  },
};

export const Touch: Story = {
  args: {
    size: "touch",
  },
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  args: {
    placeholder:
      "ابحث...",
    "aria-label":
      "بحث",
  },
};