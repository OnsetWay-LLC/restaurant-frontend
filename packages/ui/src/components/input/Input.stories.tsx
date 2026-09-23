import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Input,
} from "./Input";

const meta = {
  title:
    "UI Primitives/Input",

  component:
    Input,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  decorators: [
    (Story) => (
      <div className="w-80">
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

    type: {
      control: "select",

      options: [
        "text",
        "email",
        "password",
        "number",
        "tel",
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
    size: "md",
    type: "text",
    placeholder:
      "Enter value...",
  },
} satisfies Meta<typeof Input>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Playground: Story = {};

export const Default: Story = {
  args: {
    placeholder:
      "Enter your name",
  },
};

export const Filled: Story = {
  args: {
    defaultValue:
      "Rama",
  },
};

export const Email: Story = {
  args: {
    type: "email",
    placeholder:
      "name@example.com",
  },
};

export const Password: Story = {
  args: {
    type: "password",
    defaultValue:
      "secret-password",
  },
};

export const Invalid: Story = {
  args: {
    isInvalid: true,
    defaultValue:
      "Wrong value",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    defaultValue:
      "Disabled value",
  },
};

export const ReadOnly: Story = {
  args: {
    readOnly: true,
    defaultValue:
      "INV-2026-00125",
  },
};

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
export const AllStates: Story = {
  render: () => (
    <div className="w-96 space-y-4">
      <Input
        placeholder="Default"
      />

      <Input
        defaultValue="Filled value"
      />

      <Input
        isInvalid
        defaultValue="Invalid value"
      />

      <Input
        disabled
        defaultValue="Disabled value"
      />

      <Input
        readOnly
        defaultValue="Read only value"
      />
    </div>
  ),
};
export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  args: {
    placeholder:
      "أدخل الاسم",
  },
};
export const WithLabel: Story = {
  render: () => (
    <div className="w-80">
      <label
        htmlFor="email"
        className="
          mb-2
          block
          type-label
          font-medium
          text-fg
        "
      >
        Email
      </label>

      <Input
        id="email"
        type="email"
        placeholder="name@example.com"
      />
    </div>
  ),
};
export const WithErrorMessage: Story = {
  render: () => (
    <div className="w-80">
      <label
        htmlFor="email-error"
        className="
          mb-2
          block
          type-label
          font-medium
          text-fg
        "
      >
        Email
      </label>

      <Input
        id="email-error"
        type="email"
        isInvalid
        defaultValue="wrong-email"
        aria-describedby="email-error-message"
      />

      <p
        id="email-error-message"
        className="
          mt-2
          type-caption
          text-danger
        "
      >
        Enter a valid email address.
      </p>
    </div>
  ),
};