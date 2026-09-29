import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Ban,
  Pencil,
  UserRound,
  UserX,
} from "lucide-react";

import {
  RowActionsMenu,
} from "./RowActionsMenu";

const meta = {
  title: "Composites/RowActionsMenu",
  component: RowActionsMenu,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    label: "Actions for Sara Nabil",
    items: [
      { id: "open", label: "Open profile", icon: <UserRound />, onSelect: () => {} },
      { id: "edit", label: "Edit", icon: <Pencil />, onSelect: () => {} },
      { id: "suspend", label: "Suspend", icon: <Ban />, destructive: true, separatorBefore: true, onSelect: () => {} },
      { id: "terminate", label: "Terminate account", icon: <UserX />, destructive: true, onSelect: () => {} },
    ],
  },
} satisfies Meta<typeof RowActionsMenu>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Arabic: Story = {
  args: {
    dir: "rtl",
    label: "إجراءات سارة نبيل",
    items: [
      { id: "open", label: "فتح البروفايل", icon: <UserRound />, onSelect: () => {} },
      { id: "edit", label: "تعديل", icon: <Pencil />, onSelect: () => {} },
      { id: "suspend", label: "إيقاف مؤقت", icon: <Ban />, destructive: true, separatorBefore: true, onSelect: () => {} },
    ],
  },
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};
