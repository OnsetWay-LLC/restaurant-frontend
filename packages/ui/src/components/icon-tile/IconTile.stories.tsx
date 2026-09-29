import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Building2,
  Settings,
} from "lucide-react";

import {
  IconTile,
} from "./IconTile";

const meta = {
  title: "UI Primitives/IconTile",
  component: IconTile,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    icon: <Settings />,
  },
} satisfies Meta<typeof IconTile>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-4">
      <IconTile icon={<Settings />} size="sm" />
      <IconTile icon={<Settings />} size="md" />
      <IconTile icon={<Settings />} size="lg" />
      <IconTile icon={<Building2 />} size="xl" shape="circle" />
    </div>
  ),
};
