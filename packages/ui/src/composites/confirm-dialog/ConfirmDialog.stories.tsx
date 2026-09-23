import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Trash2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "../../components/button";

import {
  ConfirmDialog,
} from "./ConfirmDialog";

const meta = {
  title:
    "Composite Components/ConfirmDialog",

  component:
    ConfirmDialog,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    trigger: (
      <Button>
        Open
      </Button>
    ),

    title:
      "Delete this item?",

    description:
      "This action cannot be undone.",

    cancelLabel:
      "Cancel",

    confirmLabel:
      "Delete",

    onConfirm:
      () => {},
  },
} satisfies Meta<
  typeof ConfirmDialog
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {};

function ConfirmExample() {
  const { t } =
    useTranslation("common");

  return (
    <ConfirmDialog
      trigger={
        <Button
          variant="destructive"
        >
          <Trash2
            aria-hidden="true"
            className="size-4"
          />

          {t("ui.delete")}
        </Button>
      }
      title={
        t(
          "composite.confirmTitle",
        )
      }
      description={
        t(
          "composite.confirmDescription",
        )
      }
      cancelLabel={
        t(
          "composite.cancel",
        )
      }
      confirmLabel={
        t(
          "composite.confirm",
        )
      }
      confirmLoadingLabel={
        t(
          "composite.confirming",
        )
      }
      onConfirm={async () => {
        await new Promise(
          (resolve) =>
            setTimeout(
              resolve,
              1200,
            ),
        );
      }}
    />
  );
}

export const Translated: Story = {
  render: () => (
    <ConfirmExample />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <ConfirmExample />
  ),
};