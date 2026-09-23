import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  ChefHat,
  Leaf,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Chip,
} from "./Chip";

const meta = {
  title:
    "UI Primitives/Chip",

  component:
    Chip,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  argTypes: {
    tone: {
      control: "select",

      options: [
        "neutral",
        "brand",
      ],
    },
  },

  args: {
    children: "Category",
  },
} satisfies Meta<typeof Chip>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Neutral: Story = {
  args: {
    tone: "neutral",
  },
};

export const Brand: Story = {
  args: {
    tone: "brand",
  },
};

function TranslatedChips() {
  const { t } =
    useTranslation("common");

  return (
    <div className="flex flex-wrap gap-3">
      <Chip tone="brand">
        <Leaf
          aria-hidden="true"
          className="size-4"
        />

        {t("ui.vegetarian")}
      </Chip>

      <Chip>
        <ChefHat
          aria-hidden="true"
          className="size-4"
        />

        {t("ui.kitchen")}
      </Chip>
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedChips />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedChips />
  ),
};