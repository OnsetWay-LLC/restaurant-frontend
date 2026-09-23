import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Pencil,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
} from "../icon-button";

import {
  Tooltip,
} from "./Tooltip";

const meta = {
  title:
    "UI Primitives/Tooltip",

  component:
    Tooltip,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    content:
      "Tooltip content",

    children: (
      <button type="button">
        Hover me
      </button>
    ),
  },
} satisfies Meta<typeof Tooltip>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Playground: Story = {};

export const Bottom: Story = {
  args: {
    side: "bottom",
  },
};

export const Right: Story = {
  args: {
    side: "right",
  },
};

function EditTooltip() {
  const { t } =
    useTranslation("common");

  return (
    <Tooltip
      content={
        t("ui.edit")
      }
    >
      <IconButton
        icon={
          <Pencil className="size-4" />
        }
        aria-label={
          t("ui.edit")
        }
      />
    </Tooltip>
  );
}

export const Translated: Story = {
  render: () => (
    <EditTooltip />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <EditTooltip />
  ),
};