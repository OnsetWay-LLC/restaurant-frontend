import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorState,
} from "./ErrorState";

const meta = {
  title:
    "Composite Components/ErrorState",

  component:
    ErrorState,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    title:
      "Something went wrong",
  },
} satisfies Meta<typeof ErrorState>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {};

function TranslatedErrorState() {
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
      <ErrorState
        title={
          t(
            "composite.errorTitle",
          )
        }
        description={
          t(
            "composite.errorDescription",
          )
        }
        retryLabel={
          t(
            "composite.retry",
          )
        }
        onRetry={() => {}}
      />
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedErrorState />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedErrorState />
  ),
};