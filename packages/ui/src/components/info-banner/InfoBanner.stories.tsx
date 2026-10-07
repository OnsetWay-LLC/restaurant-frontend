import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Ban,
  CircleCheck,
  KeyRound,
  LockKeyhole,
  Plug,
} from "lucide-react";

import {
  Button,
} from "../button";

import {
  InfoBanner,
} from "./InfoBanner";

const meta = {
  title: "UI Primitives/InfoBanner",
  component: InfoBanner,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    title: "Account locked until 10:45",
    description: "Too many failed sign-in attempts.",
    icon: <LockKeyhole />,
    tone: "danger",
  },
} satisfies Meta<typeof InfoBanner>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Danger: Story = {};

export const Warning: Story = {
  args: {
    tone: "warning",
    icon: <KeyRound />,
    title: "Must change password on first sign-in",
    description: undefined,
  },
};

export const Neutral: Story = {
  args: {
    tone: "neutral",
    icon: <Ban />,
    title: "Deactivated on 20 Sep 2026",
    description: "Reason: left the company",
  },
};

export const Success: Story = {
  args: {
    tone: "success",
    icon: <CircleCheck />,
    title: "Count approved on 7 Oct 2026",
    description: "The differences were posted as adjustments.",
  },
};

export const InfoWithAction: Story = {
  args: {
    tone: "info",
    icon: <Plug />,
    title: "Not connected yet",
    description: "This action will work once the server supports it.",
    action: (
      <Button size="sm" variant="outline">
        Learn more
      </Button>
    ),
  },
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  args: {
    title: "الحساب مقفول مؤقتاً حتى 10:45",
    description: "محاولات دخول فاشلة كثيرة.",
  },
};
