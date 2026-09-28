import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Badge,
} from "../badge";

import {
  Collapsible,
} from "./Collapsible";

const meta = {
  title: "UI Primitives/Collapsible",
  component: Collapsible,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    title: "Organization",
    meta: <Badge variant="neutral">5</Badge>,
    defaultOpen: true,
    children: (
      <ul className="divide-y divide-border">
        {["View branches", "Create branches", "Update branches"].map((name) => (
          <li key={name} className="flex items-center justify-between px-5 py-3 type-body-sm">
            {name}
            <Badge variant="success">Allowed</Badge>
          </li>
        ))}
      </ul>
    ),
  },
} satisfies Meta<typeof Collapsible>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Open: Story = {};

export const Closed: Story = {
  args: { defaultOpen: false },
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  args: { title: "المنظمة" },
};
