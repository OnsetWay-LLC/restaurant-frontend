import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Checkbox,
} from "./Checkbox";

const meta = {
  title:
    "UI Primitives/Checkbox",

  component:
    Checkbox,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<typeof Checkbox>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Unchecked: Story = {};

export const Checked: Story = {
  args: {
    defaultChecked: true,
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};

export const DisabledChecked: Story = {
  args: {
    disabled: true,
    defaultChecked: true,
  },
};

function TranslatedCheckbox() {
  const { t } =
    useTranslation("common");

  return (
    <label
      className="
        flex
        cursor-pointer
        items-center
        gap-2
        type-body
        text-fg
      "
    >
      <Checkbox />

      <span>
        {t("ui.acceptTerms")}
      </span>
    </label>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedCheckbox />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedCheckbox />
  ),
};