import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "../button";

import {
  Toaster,
} from "./Toaster";

import {
  toast,
} from "./toast-store";

const meta = {
  title: "UI Primitives/Toast",
  component: Toaster,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    closeLabel: "Dismiss notification",
  },
} satisfies Meta<typeof Toaster>;

export default meta;

type Story = StoryObj<typeof meta>;

function Demo() {
  const { t } = useTranslation("common");

  return (
    <div className="flex flex-wrap gap-2">
      <Button onClick={() => toast.success("Role assigned", { description: "Cashier · Abdoun" })}>
        Success
      </Button>

      <Button
        variant="destructive"
        onClick={() =>
          toast.error("Couldn't save", {
            description: "Check your connection and try again.",
          })
        }
      >
        Error
      </Button>

      <Button
        variant="outline"
        onClick={() =>
          toast.warning("User added", {
            description: "The verification email couldn't be sent. Resend it from their profile.",
          })
        }
      >
        Warning
      </Button>

      <Button variant="outline" onClick={() => toast.info("Branch switched to Abdoun")}>
        Info
      </Button>

      <Toaster closeLabel={t("overlay.dismissNotification")} />
    </div>
  );
}

/*
 * Hover a toast to pause its 4s timer.
 * At most 3 are shown.
 */
export const Default: Story = {
  render: () => <Demo />,
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <Demo />,
};
