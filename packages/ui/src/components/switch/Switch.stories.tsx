import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Switch,
} from "./Switch";

const meta = {
  title:
    "UI Primitives/Switch",

  component:
    Switch,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<typeof Switch>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Off: Story = {};

export const On: Story = {
  args: {
    defaultChecked: true,
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};

export const DisabledOn: Story = {
  args: {
    disabled: true,
    defaultChecked: true,
  },
};

function NotificationSwitch() {
  const { t } =
    useTranslation("common");

  return (
    <label
      className="
        flex
        cursor-pointer
        items-center
        gap-3
        type-body
        text-fg
      "
    >
      <Switch />

      <span>
        {t("ui.notifications")}
      </span>
    </label>
  );
}

export const Translated: Story = {
  render: () => (
    <NotificationSwitch />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <NotificationSwitch />
  ),
};