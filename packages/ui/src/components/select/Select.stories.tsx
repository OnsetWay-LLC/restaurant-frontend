import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Select,
} from "./Select";

const meta = {
  title: "UI Primitives/Select",
  component: Select,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],

  args: {
    "aria-label":
      "Choose an option",

    placeholder:
      "Choose an option",

    options: [
      {
        value: "one",
        label: "Option 1",
      },
      {
        value: "two",
        label: "Option 2",
      },
    ],
  },
} satisfies Meta<typeof Select>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = {
  args: {
    defaultValue: "one",
  },
};

export const Invalid: Story = {
  args: {
    isInvalid: true,
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};

export const Touch: Story = {
  args: {
    size: "touch",
  },
};

function TranslatedSelect() {
  const { t } =
    useTranslation("common");

  return (
    <Select
      aria-label={
        t("ui.chooseOption")
      }
      placeholder={
        t("ui.chooseOption")
      }
      options={[
        {
          value: "dine-in",
          label:
            t("ui.dineIn"),
        },
        {
          value: "takeaway",
          label:
            t("ui.takeaway"),
        },
        {
          value: "delivery",
          label:
            t("ui.delivery"),
        },
      ]}
    />
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedSelect />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedSelect />
  ),
};