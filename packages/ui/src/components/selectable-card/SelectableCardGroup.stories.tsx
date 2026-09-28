import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Badge,
} from "../badge";

import {
  SelectableCardGroup,
} from "./SelectableCardGroup";

const meta = {
  title: "UI Primitives/SelectableCardGroup",
  component: SelectableCardGroup,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    "aria-label": "Role",
    options: [],
  },
} satisfies Meta<typeof SelectableCardGroup>;

export default meta;

type Story = StoryObj<typeof meta>;

function RolePicker({ invalid = false }: { invalid?: boolean }) {
  const [value, setValue] = useState("cashier");

  return (
    <div className="max-w-md">
      <SelectableCardGroup
        aria-label="Role"
        dir={i18n.dir()}
        value={value}
        onValueChange={setValue}
        isInvalid={invalid}
        options={[
          {
            value: "cashier",
            title: "Cashier",
            description: "POS cashier role · 12 permissions",
            meta: <Badge variant="neutral">System</Badge>,
          },
          {
            value: "manager",
            title: "Branch manager",
            description: "Runs one branch · 34 permissions",
            meta: (
              <>
                <Badge variant="neutral">System</Badge>
                <Badge variant="info">2FA</Badge>
              </>
            ),
          },
          {
            value: "floor",
            title: "Floor supervisor",
            description: "Custom role · 8 permissions",
          },
          {
            value: "inactive",
            title: "Old role",
            description: "Inactive",
            disabled: true,
          },
        ]}
      />
    </div>
  );
}

export const Default: Story = {
  render: () => <RolePicker />,
};

export const Invalid: Story = {
  render: () => <RolePicker invalid />,
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <RolePicker />,
};
