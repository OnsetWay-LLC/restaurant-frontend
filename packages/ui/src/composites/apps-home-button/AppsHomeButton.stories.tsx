import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  AppsHomeButton,
} from "./AppsHomeButton";

const meta = {
  title: "Composites/AppsHomeButton",
  component: AppsHomeButton,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    href: "/apps?stay=1",
    label: "Apps",
  },
} satisfies Meta<typeof AppsHomeButton>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Button: Story = {};

export const IconOnly: Story = {
  args: {
    appearance: "icon",
  },
};

export const Back: Story = {
  args: {
    appearance: "back",
    label: "Back to apps",
  },
};

export const Arabic: Story = {
  args: {
    appearance: "back",
    label: "العودة إلى التطبيقات",
  },
  render: (args) => (
    <div dir="rtl">
      <AppsHomeButton {...args} />
    </div>
  ),
};
