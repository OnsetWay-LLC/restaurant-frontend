import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Meter,
} from "./Meter";

const meta = {
  title: "UI Primitives/Meter",
  component: Meter,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    value: 64,
    max: 100,
    label: "Abdoun store",
  },
} satisfies Meta<typeof Meter>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/*
 * An item's stock across warehouses.
 */
export const Distribution: Story = {
  render: () => (
    <div className="max-w-sm space-y-3">
      {[
        { name: "Central store", qty: 97.5 },
        { name: "Abdoun store", qty: 40 },
        { name: "Sweifieh bar", qty: 0 },
      ].map((row) => (
        <div key={row.name} className="space-y-1.5">
          <div className="flex justify-between type-body-sm">
            <span>{row.name}</span>
            <span className="font-bold tabular-nums">{row.qty}</span>
          </div>
          <Meter
            value={row.qty}
            max={97.5}
            label={row.name}
            tone={row.qty <= 0 ? "danger" : "brand"}
          />
        </div>
      ))}
    </div>
  ),
};
