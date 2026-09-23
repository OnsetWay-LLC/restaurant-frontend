import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Spinner,
} from "./Spinner";

const meta = {
  title:
    "UI Primitives/Spinner",

  component:
    Spinner,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    label:
      "Loading",
  },
} satisfies Meta<typeof Spinner>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Default: Story = {};

export const Small: Story = {
  args: {
    size: "sm",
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

export const Muted: Story = {
  args: {
    tone: "muted",
  },
};

export const AllSizes: Story = {
  render: () => (
    <div className="flex items-center gap-5">
      <Spinner
        size="sm"
        label="Loading"
      />

      <Spinner
        size="md"
        label="Loading"
      />

      <Spinner
        size="lg"
        label="Loading"
      />

      <Spinner
        size="touch"
        label="Loading"
      />
    </div>
  ),
};

function TranslatedSpinner() {
  const { t } =
    useTranslation("common");

  return (
    <Spinner
      label={
        t("ui.loading")
      }
    />
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedSpinner />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedSpinner />
  ),
};