import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  StatusBadge,
} from "./StatusBadge";

const meta = {
  title:
    "Composite Components/StatusBadge",

  component:
    StatusBadge,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    status: "active",
    children: "Active",
  },
} satisfies Meta<
  typeof StatusBadge
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Active: Story = {};

export const Pending: Story = {
  args: {
    status: "pending",
    children: "Pending",
  },
};

export const Error: Story = {
  args: {
    status: "error",
    children: "Error",
  },
};

/*
 * Stopped by hand (a blocked batch) or
 * closed for good (a locked period).
 */
export const Locked: Story = {
  args: {
    status: "locked",
    children: "Blocked",
  },
};

function StatusExample() {
  const { t } =
    useTranslation("common");

  return (
    <div
      className="
        flex
        flex-wrap
        gap-3
      "
    >
      <StatusBadge
        status="active"
      >
        {t("ui.active")}
      </StatusBadge>

      <StatusBadge
        status="pending"
      >
        {t("ui.pending")}
      </StatusBadge>

      <StatusBadge
        status="inactive"
      >
        {t("ui.inactive")}
      </StatusBadge>
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <StatusExample />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <StatusExample />
  ),
};