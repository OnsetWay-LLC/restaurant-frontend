import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Building2,
  MapPin,
} from "lucide-react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  SegmentedControl,
} from "./SegmentedControl";

const meta = {
  title: "UI Primitives/SegmentedControl",
  component: SegmentedControl,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    "aria-label": "Scope",
    options: [],
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;

type Story = StoryObj<typeof meta>;

function ScopeDemo({
  withDescriptions = false,
  size,
  disabled,
}: {
  withDescriptions?: boolean;
  size?: "sm" | "md";
  disabled?: boolean;
}) {
  const [value, setValue] = useState("tenant");

  return (
    <div className="w-[26rem] max-w-[90vw]">
      <SegmentedControl
        aria-label="Scope"
        dir={i18n.dir()}
        size={size}
        disabled={disabled}
        value={value}
        onValueChange={setValue}
        options={[
          {
            value: "tenant",
            label: "Whole restaurant",
            icon: <Building2 />,
            description: withDescriptions ? "Every branch" : undefined,
          },
          {
            value: "branch",
            label: "Specific branches",
            icon: <MapPin />,
            description: withDescriptions ? "Pick one or more" : undefined,
          },
        ]}
      />
    </div>
  );
}

export const Default: Story = {
  render: () => <ScopeDemo />,
};

export const WithDescriptions: Story = {
  render: () => <ScopeDemo withDescriptions />,
};

export const Small: Story = {
  render: () => <ScopeDemo size="sm" />,
};

export const Disabled: Story = {
  render: () => <ScopeDemo disabled />,
};

function FilterDemo() {
  const [value, setValue] = useState("all");

  return (
    <div className="w-[34rem] max-w-[90vw]">
      <SegmentedControl
        aria-label="Status"
        dir={i18n.dir()}
        size="sm"
        value={value}
        onValueChange={setValue}
        options={[
          { value: "all", label: "All", count: 8 },
          { value: "active", label: "Active", count: 4 },
          { value: "suspended", label: "Suspended", count: 0 },
          { value: "terminated", label: "Terminated", count: 4 },
        ]}
      />
    </div>
  );
}

/*
 * List filters: each tab shows how many
 * items it would show.
 */
export const WithCounts: Story = {
  render: () => <FilterDemo />,
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <ScopeDemo withDescriptions />,
};
