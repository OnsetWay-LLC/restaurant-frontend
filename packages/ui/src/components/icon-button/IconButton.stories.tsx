import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Bell,
  Pencil,
  Plus,
  Save,
  Search,
  Settings,
  Trash2,
  X,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
} from "./IconButton";

const meta = {
  title:
    "UI Primitives/IconButton",

  component:
    IconButton,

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
      ],
    },

    size: {
      control: "select",

      options: [
        "sm",
        "md",
        "lg",
        "touch",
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
    icon: (
      <Search className="size-4" />
    ),

    "aria-label":
      "Search",
  },
} satisfies Meta<typeof IconButton>;

export default meta;

type Story =
  StoryObj<typeof meta>;
  export const Playground: Story = {
  args: {
    variant: "ghost",
    size: "md",
  },
};
export const Primary: Story = {
  args: {
    variant: "primary",

    icon: (
      <Plus className="size-4" />
    ),

    "aria-label":
      "Add",
  },
};

export const Secondary: Story = {
  args: {
    variant: "secondary",

    icon: (
      <Bell className="size-4" />
    ),

    "aria-label":
      "Notifications",
  },
};

export const Outline: Story = {
  args: {
    variant: "outline",

    icon: (
      <Pencil className="size-4" />
    ),

    "aria-label":
      "Edit",
  },
};

export const Ghost: Story = {
  args: {
    variant: "ghost",

    icon: (
      <Settings className="size-4" />
    ),

    "aria-label":
      "Settings",
  },
};

export const Destructive: Story = {
  args: {
    variant: "destructive",

    icon: (
      <Trash2 className="size-4" />
    ),

    "aria-label":
      "Delete",
  },
};
export const AllSizes: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <IconButton
        size="sm"
        icon={
          <Search className="size-4" />
        }
        aria-label="Search small"
      />

      <IconButton
        size="md"
        icon={
          <Search className="size-4" />
        }
        aria-label="Search medium"
      />

      <IconButton
        size="lg"
        icon={
          <Search className="size-5" />
        }
        aria-label="Search large"
      />

      <IconButton
        size="touch"
        icon={
          <Search className="size-6" />
        }
        aria-label="Search touch"
      />
    </div>
  ),
};

export const Disabled: Story = {
  args: {
    disabled: true,

    icon: (
      <Settings className="size-4" />
    ),

    "aria-label":
      "Settings",
  },
};

export const Loading: Story = {
  args: {
    isLoading: true,

    icon: (
      <Save className="size-4" />
    ),

    "aria-label":
      "Save",
  },
};
export const Close: Story = {
  args: {
    variant: "ghost",

    icon: (
      <X className="size-4" />
    ),

    "aria-label":
      "Close",
  },
};
function TranslatedIconButton() {
  const { t } =
    useTranslation("common");

  return (
    <IconButton
      variant="primary"

      icon={
        <Save className="size-4" />
      }

      aria-label={
        t("actions.save")
      }
    />
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedIconButton />
  ),
};
export const RTLToolbar: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <div className="flex gap-2">
      <IconButton
        icon={
          <Search className="size-4" />
        }
        aria-label="بحث"
      />

      <IconButton
        icon={
          <Settings className="size-4" />
        }
        aria-label="إعدادات"
      />

      <IconButton
        icon={
          <X className="size-4" />
        }
        aria-label="إغلاق"
      />
    </div>
  ),
};