import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  ShoppingCart,
} from "lucide-react";

import {
  AppTopBar,
} from "./AppTopBar";

const meta = {
  title: "Composites/AppTopBar",
  component: AppTopBar,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  args: {
    appName: "POS",
    appIcon: <ShoppingCart />,
    homeHref: "/apps?stay=1",
    homeLabel: "Apps",
    accountHref: "/account",
    accountLabel: "My account",
    signOutLabel: "Sign out",
    onSignOut: () => undefined,
  },
} satisfies Meta<typeof AppTopBar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Arabic: Story = {
  args: {
    appName: "نقاط البيع",
    homeLabel: "التطبيقات",
    accountLabel: "حسابي",
    signOutLabel: "تسجيل الخروج",
  },
  render: (args) => (
    <div dir="rtl">
      <AppTopBar {...args} />
    </div>
  ),
};
