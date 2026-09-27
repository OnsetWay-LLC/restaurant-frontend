import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  KeyRound,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";

import {
  Badge,
} from "../../components/badge";

import {
  Button,
} from "../../components/button";

import {
  StatusBadge,
} from "../status-badge";

import {
  DetailHeader,
} from "./DetailHeader";

const meta = {
  title: "Composites/DetailHeader",
  component: DetailHeader,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    title: "Ahmad Saleh",
    avatarName: "Ahmad Saleh",
    subtitle: "@ahmad · ahmad@example.com",
    back: <a href="#users">Users</a>,
    status: <StatusBadge status="active">Active</StatusBadge>,
  },
} satisfies Meta<typeof DetailHeader>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Active: Story = {
  args: {
    badges: (
      <Badge variant="info">
        <ShieldCheck aria-hidden="true" className="size-3.5" /> 2FA on
      </Badge>
    ),
    actions: <Button variant="outline">Add role</Button>,
  },
};

/*
 * Suspended + warnings (locked, must change
 * password).
 */
export const SuspendedWithWarnings: Story = {
  args: {
    title: "Sara Nabil",
    avatarName: "Sara Nabil",
    subtitle: "@sara · sara@example.com",
    status: <StatusBadge status="warning">Suspended</StatusBadge>,
    badges: (
      <>
        <Badge variant="danger">
          <LockKeyhole aria-hidden="true" className="size-3.5" /> Locked until 10:45
        </Badge>
        <Badge variant="warning">
          <KeyRound aria-hidden="true" className="size-3.5" /> Must change password
        </Badge>
      </>
    ),
  },
};

/*
 * Same shape while loading: no jump.
 */
export const Loading: Story = {
  args: {
    isLoading: true,
  },
};

export const WithoutAvatar: Story = {
  args: {
    avatarName: undefined,
    title: "Cashier",
    subtitle: "CASHIER · System role",
  },
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  args: {
    title: "أحمد صالح",
    avatarName: "أحمد صالح",
    subtitle: "@ahmad · ahmad@example.com",
    back: <a href="#users">المستخدمون</a>,
    status: <StatusBadge status="active">نشط</StatusBadge>,
    actions: <Button variant="outline">إضافة دور</Button>,
  },
};

export const Mobile: Story = {
  globals: { viewport: { value: "mobile1" } },
  args: {
    actions: <Button variant="outline">Add role</Button>,
  },
};
