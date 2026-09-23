import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Textarea,
} from "./Textarea";

const meta = {
  title:
    "UI Primitives/Textarea",

  component:
    Textarea,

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

  argTypes: {
    size: {
      control: "select",

      options: [
        "sm",
        "md",
        "lg",
        "touch",
      ],
    },

    isInvalid: {
      control: "boolean",
    },

    disabled: {
      control: "boolean",
    },

    readOnly: {
      control: "boolean",
    },
  },

  args: {
    placeholder:
      "Enter description...",
    size:
      "md",
  },
} satisfies Meta<typeof Textarea>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Playground: Story = {};

export const Filled: Story = {
  args: {
    defaultValue:
      "This is a restaurant item description.",
  },
};

export const Invalid: Story = {
  args: {
    isInvalid: true,
    defaultValue:
      "Invalid description",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    defaultValue:
      "Disabled description",
  },
};

export const ReadOnly: Story = {
  args: {
    readOnly: true,
    defaultValue:
      "Read-only notes.",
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
      "أدخل الوصف...",
  },
};