import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Plus,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "../../components/button";

import {
  EmptyState,
} from "./EmptyState";

const meta = {
  title:
    "Composite Components/EmptyState",

  component:
    EmptyState,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    title: "No data yet",
  },
} satisfies Meta<typeof EmptyState>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {};

export const WithDescription: Story = {
  args: {
    description:
      "There is nothing to display yet.",
  },
};

function TranslatedEmptyState() {
  const { t } =
    useTranslation("common");

  return (
    <div
      className="
        w-[600px]

        rounded-card

        border
        border-border

        bg-surface
      "
    >
      <EmptyState
        title={
          t(
            "composite.noDataTitle",
          )
        }
        description={
          t(
            "composite.noDataDescription",
          )
        }
        action={
          <Button>
            <Plus
              aria-hidden="true"
              className="size-4"
            />

            {t(
              "composite.createFirst",
            )}
          </Button>
        }
      />
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedEmptyState />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedEmptyState />
  ),
};