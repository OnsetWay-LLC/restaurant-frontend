import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  CalendarDays,
  Fingerprint,
  House,
  Inbox,
  LayoutGrid,
  ShieldCheck,
} from "lucide-react";

import {
  BottomTabBar,
} from "../bottom-tab-bar";

import {
  BrandSidebar,
} from "./BrandSidebar";

const items = [
  { key: "home", label: "Home", icon: <House />, href: "#", active: true },
  { key: "schedule", label: "Schedule", icon: <CalendarDays />, href: "#" },
  { key: "attendance", label: "Attendance", icon: <Fingerprint />, href: "#" },
  { key: "requests", label: "Requests", icon: <Inbox />, href: "#" },
  { key: "security", label: "Security", icon: <ShieldCheck />, href: "#" },
];

const meta = {
  title: "Composites/BrandSidebar",
  component: BrandSidebar,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
  args: {
    ariaLabel: "My account",
    header: <span className="type-section-title font-bold">My account</span>,
    items,
    secondaryItems: [{ key: "apps", label: "Apps", icon: <LayoutGrid />, href: "#" }],
    onNavigate: () => undefined,
    user: { name: "Sara Nabil", initials: "SN", subtitle: "EMP-00001" },
    signOutLabel: "Sign out",
    onSignOut: () => undefined,
  },
  render: (args) => (
    <div className="flex min-h-dvh bg-app-bg">
      <BrandSidebar {...args} />
      <div className="flex-1 p-6 text-fg">Content</div>
      <BottomTabBar
        ariaLabel="My account"
        items={args.items}
      />
    </div>
  ),
} satisfies Meta<typeof BrandSidebar>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Arabic: Story = {
  args: {
    header: <span className="type-section-title font-bold">حسابي</span>,
    items: [
      { key: "home", label: "الرئيسية", icon: <House />, href: "#", active: true },
      { key: "schedule", label: "جدولي", icon: <CalendarDays />, href: "#" },
      { key: "attendance", label: "حضوري", icon: <Fingerprint />, href: "#" },
      { key: "requests", label: "طلباتي", icon: <Inbox />, href: "#" },
      { key: "security", label: "الأمان", icon: <ShieldCheck />, href: "#" },
    ],
    secondaryItems: [{ key: "apps", label: "التطبيقات", icon: <LayoutGrid />, href: "#" }],
    user: { name: "سارة نبيل", initials: "س", subtitle: "EMP-00001" },
    signOutLabel: "تسجيل الخروج",
  },
  render: (args) => (
    <div
      dir="rtl"
      className="flex min-h-dvh bg-app-bg"
    >
      <BrandSidebar {...args} />
      <div className="flex-1 p-6 text-fg">المحتوى</div>
    </div>
  ),
};
