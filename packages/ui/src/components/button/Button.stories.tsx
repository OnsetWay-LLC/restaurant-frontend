import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Save,
  Trash2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "./Button";

const meta = {
  title:
    "UI Primitives/Button",

  component:
    Button,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  argTypes: {
    variant: {
      control: "select",

      options: [
        "primary",
        "secondary",
        "inverted",
        "outline",
        "ghost",
        "destructive",
        "destructive-outline",
      ],
    },

    size: {
      control: "select",

      options: [
        "sm",
        "md",
        "lg",
        "touch",
        "icon",
      ],
    },

    isLoading: {
      control: "boolean",
    },

    disabled: {
      control: "boolean",
    },
  },

  args: {
    children:
      "Button",
  },
} satisfies Meta<typeof Button>;

export default meta;

type Story =
  StoryObj<typeof meta>;

  export const Playground: Story = {
  args: {
    variant:
      "primary",

    size:
      "md",

    children:
      "Button",
  },
};
export const Primary: Story = {
  args: {
    variant: "primary",
    children: "Primary",
  },
};

export const Secondary: Story = {
  args: {
    variant: "secondary",
    children: "Secondary",
  },
};

export const Inverted: Story = {
  args: {
    variant: "inverted",
    children: "Inverted",
  },
};

export const Outline: Story = {
  args: {
    variant: "outline",
    children: "Outline",
  },
};

export const Ghost: Story = {
  args: {
    variant: "ghost",
    children: "Ghost",
  },
};

export const Destructive: Story = {
  args: {
    variant: "destructive",
    children: "Delete",
  },
};

export const Small: Story = {
  args: {
    size: "sm",
    children: "Small",
  },
};

export const Medium: Story = {
  args: {
    size: "md",
    children: "Medium",
  },
};

export const Large: Story = {
  args: {
    size: "lg",
    children: "Large",
  },
};

export const Touch: Story = {
  args: {
    size: "touch",
    children: "Touch",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    children: "Disabled",
  },
};

export const Loading: Story = {
  args: {
    isLoading: true,
    children: "Save",
  },
};

export const LoadingWithText: Story = {
  args: {
    isLoading: true,
    loadingText:
      "Saving...",
    children:
      "Save",
  },
};
export const WithIcon: Story = {
  render: () => (
    <Button>
      <Save
        aria-hidden="true"
        className="size-4"
      />

      Save
    </Button>
  ),
};
export const DestructiveWithIcon: Story = {
  render: () => (
    <Button
      variant="destructive"
    >
      <Trash2
        aria-hidden="true"
        className="size-4"
      />

      Delete
    </Button>
  ),
};
export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">

      <Button variant="primary">
        Primary
      </Button>

      <Button variant="secondary">
        Secondary
      </Button>

      <Button variant="inverted">
        Inverted
      </Button>

      <Button variant="outline">
        Outline
      </Button>

      <Button variant="ghost">
        Ghost
      </Button>

      <Button variant="destructive">
        Destructive
      </Button>

    </div>
  ),
};
export const AllSizes: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">

      <Button size="sm">
        Small
      </Button>

      <Button size="md">
        Medium
      </Button>

      <Button size="lg">
        Large
      </Button>

      <Button size="touch">
        Touch
      </Button>

    </div>
  ),
};
export const AllStates: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">

      <Button>
        Default
      </Button>

      <Button disabled>
        Disabled
      </Button>

      <Button isLoading>
        Loading
      </Button>

      <Button
        isLoading
        loadingText="Saving..."
      >
        Save
      </Button>

    </div>
  ),
};
function TranslatedSaveButton() {
  const { t } =
    useTranslation(
      "common",
    );

  return (
    <Button variant="primary">
      {t("actions.save")}
    </Button>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedSaveButton />
  ),
};
export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedSaveButton />
  ),
};
export const DarkPrimary: Story = {
  globals: {
    theme: "dark",
  },

  args: {
    variant:
      "primary",

    children:
      "Primary",
  },
};