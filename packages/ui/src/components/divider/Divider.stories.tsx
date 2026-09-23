import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Divider,
} from "./Divider";

const meta = {
  title:
    "UI Primitives/Divider",

  component:
    Divider,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<typeof Divider>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Horizontal: Story = {
  render: () => (
    <div className="w-80">
      <Divider />
    </div>
  ),
};

export const Vertical: Story = {
  render: () => (
    <div className="flex h-20 items-center gap-4">
      <span>Left</span>

      <Divider
        orientation="vertical"
      />

      <span>Right</span>
    </div>
  ),
};

export const WithLabel: Story = {
  render: () => (
    <div className="w-80">
      <Divider label="or" />
    </div>
  ),
};

function TranslatedDivider() {
  const { t } =
    useTranslation("common");

  return (
    <div className="w-80">
      <Divider
        label={
          t("ui.or")
        }
      />
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedDivider />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedDivider />
  ),
};