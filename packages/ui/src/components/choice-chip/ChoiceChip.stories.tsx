import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";

import {
  ChoiceChip,
} from "./ChoiceChip";

const meta = {
  title: "UI Primitives/ChoiceChip",
  component: ChoiceChip,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    children: "Receive",
  },
} satisfies Meta<typeof ChoiceChip>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

function FilterDemo() {
  const [value, setValue] = useState<string | null>(null);

  const types = [
    { key: "receive", label: "Receive", icon: <ArrowDownToLine /> },
    { key: "issue", label: "Issue", icon: <ArrowUpFromLine /> },
    { key: "waste", label: "Waste", icon: <Trash2 /> },
    { key: "adjustment", label: "Adjustment", icon: <SlidersHorizontal /> },
  ];

  return (
    <div className="flex flex-wrap gap-2">
      <ChoiceChip selected={value === null} onClick={() => setValue(null)}>
        All types
      </ChoiceChip>
      {types.map((type) => (
        <ChoiceChip
          key={type.key}
          icon={type.icon}
          selected={value === type.key}
          onClick={() => setValue(value === type.key ? null : type.key)}
        >
          {type.label}
        </ChoiceChip>
      ))}
    </div>
  );
}

/*
 * Stock ledger type filter.
 */
export const Filter: Story = {
  render: () => <FilterDemo />,
};

export const WithCount: Story = {
  args: {
    selected: true,
    count: 12,
    children: "Frozen",
  },
};
