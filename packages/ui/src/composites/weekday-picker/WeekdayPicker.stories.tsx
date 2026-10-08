import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useState,
} from "react";

import {
  WeekdayPicker,
} from "./WeekdayPicker";

const NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const meta = {
  title: "Composites/WeekdayPicker",
  component: WeekdayPicker,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    value: [0, 1, 2, 3, 4, 6],
    onChange: () => undefined,
    dayNames: NAMES,
    "aria-label": "Working days",
  },
} satisfies Meta<typeof WeekdayPicker>;

export default meta;

type Story = StoryObj<typeof meta>;

export const SaturdayStart: Story = {
  render: (args) => {
    const [days, setDays] = useState<number[]>([0, 1, 2, 3, 4, 6]);

    return (
      <WeekdayPicker
        {...args}
        value={days}
        onChange={setDays}
      />
    );
  },
};

export const Invalid: Story = {
  args: {
    value: [],
    isInvalid: true,
  },
};
