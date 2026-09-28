import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  CheckboxList,
} from "./CheckboxList";

const meta = {
  title: "UI Primitives/CheckboxList",
  component: CheckboxList,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    "aria-label": "Branches",
    options: [],
    value: [],
    onValueChange: () => {},
  },
} satisfies Meta<typeof CheckboxList>;

export default meta;

type Story = StoryObj<typeof meta>;

function BranchPicker({ invalid = false }: { invalid?: boolean }) {
  const [value, setValue] = useState<string[]>(["ab"]);

  return (
    <div className="max-w-md">
      <CheckboxList
        aria-label="Branches"
        selectAllLabel="Select all"
        isInvalid={invalid}
        value={value}
        onValueChange={setValue}
        options={[
          { value: "hq", label: "Head Office", hint: "H0001" },
          { value: "ab", label: "Abdoun", hint: "AB01" },
          { value: "sw", label: "Sweifieh", hint: "SW01" },
          { value: "old", label: "Closed branch", hint: "OLD1", disabled: true },
        ]}
      />
    </div>
  );
}

/*
 * "Select all" shows a dash when only some
 * are selected.
 */
export const Default: Story = {
  render: () => <BranchPicker />,
};

export const Invalid: Story = {
  render: () => <BranchPicker invalid />,
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <BranchPicker />,
};
