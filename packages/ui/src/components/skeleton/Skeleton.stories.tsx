import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Skeleton,
} from "./Skeleton";

const meta = {
  title:
    "UI Primitives/Skeleton",

  component:
    Skeleton,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<typeof Skeleton>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Single: Story = {
  args: {
    className:
      "h-5 w-52",
  },
};

export const Text: Story = {
  render: () => (
    <div className="w-80 space-y-3">
      <Skeleton className="h-5 w-2/3" />

      <Skeleton className="h-4 w-full" />

      <Skeleton className="h-4 w-4/5" />
    </div>
  ),
};

export const Card: Story = {
  render: () => (
    <div className="w-80 space-y-4">
      <Skeleton className="h-40 w-full" />

      <Skeleton className="h-5 w-1/2" />

      <Skeleton className="h-4 w-full" />

      <Skeleton className="h-4 w-4/5" />
    </div>
  ),
};

export const UserRow: Story = {
  render: () => (
    <div className="flex w-80 items-center gap-3">
      <Skeleton className="size-10 rounded-full" />

      <div className="flex-1 space-y-2">
        <Skeleton className="h-4 w-1/2" />

        <Skeleton className="h-3 w-3/4" />
      </div>
    </div>
  ),
};