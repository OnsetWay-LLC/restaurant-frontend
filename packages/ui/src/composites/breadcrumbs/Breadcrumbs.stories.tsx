import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Breadcrumbs,
} from "./Breadcrumbs";

const meta = {
  title: "Composites/Breadcrumbs",
  component: Breadcrumbs,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    ariaLabel: "Breadcrumb",
    homeIcon: true,
    items: [
      { label: "Dashboard", href: "#home" },
      { label: "Organization" },
      { label: "Branches" },
    ],
  },
} satisfies Meta<typeof Breadcrumbs>;

export default meta;

type Story = StoryObj<typeof meta>;

/*
 * Current page in the brand primary color.
 */
export const Default: Story = {};

export const WithParentLink: Story = {
  args: {
    items: [
      { label: "Dashboard", href: "#home" },
      { label: "Security" },
      { label: "Users", href: "#users" },
      { label: "Ahmad Saleh" },
    ],
  },
};

/*
 * Narrow header: only the current page
 * below xl.
 */
export const Compact: Story = {
  args: {
    compact: true,
  },
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  args: {
    items: [
      { label: "لوحة التحكم", href: "#home" },
      { label: "المنظمة" },
      { label: "الفروع" },
    ],
  },
};
