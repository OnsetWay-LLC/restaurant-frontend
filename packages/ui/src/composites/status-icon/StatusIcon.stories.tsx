import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  CheckCircle2,
  Link2Off,
  LoaderCircle,
  MailWarning,
} from "lucide-react";

import {
  StatusIcon,
} from "./StatusIcon";

const meta = {
  title: "Composites/StatusIcon",
  component: StatusIcon,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    icon: <LoaderCircle />,
  },
} satisfies Meta<typeof StatusIcon>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Loading: Story = {
  args: { tone: "loading", icon: <LoaderCircle /> },
};

export const Success: Story = {
  args: { tone: "success", icon: <CheckCircle2 /> },
};

export const Warning: Story = {
  args: { tone: "warning", icon: <Link2Off /> },
};

export const Danger: Story = {
  args: { tone: "danger", icon: <MailWarning /> },
};
