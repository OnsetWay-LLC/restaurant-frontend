import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
} from "./Badge";

const meta = {
  title:
    "UI Primitives/Badge",

  component:
    Badge,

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
        "neutral",
        "primary",
        "success",
        "warning",
        "danger",
        "info",
      ],
    },
  },

  args: {
    children: "Badge",
  },
} satisfies Meta<typeof Badge>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Playground: Story = {};

export const AllVariants: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      <Badge variant="neutral">
        Neutral
      </Badge>

      <Badge variant="primary">
        Primary
      </Badge>

      <Badge variant="success">
        Success
      </Badge>

      <Badge variant="warning">
        Warning
      </Badge>

      <Badge variant="danger">
        Danger
      </Badge>

      <Badge variant="info">
        Info
      </Badge>
    </div>
  ),
};

function StatusBadges() {
  const { t } =
    useTranslation("common");

  return (
    <div className="flex flex-wrap gap-3">
      <Badge variant="success">
        {t("ui.active")}
      </Badge>

      <Badge variant="warning">
        {t("ui.pending")}
      </Badge>

      <Badge variant="neutral">
        {t("ui.inactive")}
      </Badge>
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <StatusBadges />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <StatusBadges />
  ),
};