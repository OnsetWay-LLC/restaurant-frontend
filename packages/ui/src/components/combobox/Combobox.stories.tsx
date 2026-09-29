import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Combobox,
  type ComboboxOption,
} from "./Combobox";

const COUNTRIES_EN: ComboboxOption[] = [
  { value: "EG", label: "Egypt", keywords: ["EG"] },
  { value: "JO", label: "Jordan", keywords: ["JO"] },
  { value: "KW", label: "Kuwait", keywords: ["KW"] },
  { value: "LB", label: "Lebanon", keywords: ["LB"] },
  { value: "SA", label: "Saudi Arabia", keywords: ["SA"] },
  { value: "AE", label: "United Arab Emirates", keywords: ["AE", "UAE"] },
];

const COUNTRIES_AR: ComboboxOption[] = [
  { value: "JO", label: "الأردن", keywords: ["JO", "Jordan"] },
  { value: "AE", label: "الإمارات العربية المتحدة", keywords: ["AE", "UAE"] },
  { value: "SA", label: "السعودية", keywords: ["SA", "Saudi Arabia"] },
  { value: "KW", label: "الكويت", keywords: ["KW", "Kuwait"] },
  { value: "LB", label: "لبنان", keywords: ["LB", "Lebanon"] },
  { value: "EG", label: "مصر", keywords: ["EG", "Egypt"] },
];

const meta = {
  title: "UI Primitives/Combobox",
  component: Combobox,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="h-96 w-80">
        <Story />
      </div>
    ),
  ],
  args: {
    options: COUNTRIES_EN,
    value: "JO",
    onValueChange: () => {},
    emptyLabel: "No matches",
    "aria-label": "Country",
  },
} satisfies Meta<typeof Combobox>;

export default meta;

type Story = StoryObj<typeof meta>;

function Demo({
  ar = false,
  invalid = false,
  initial = "JO",
}: {
  ar?: boolean;
  invalid?: boolean;
  initial?: string;
}) {
  const [value, setValue] = useState(initial);

  return (
    <div
      dir={ar ? "rtl" : "ltr"}
      className="space-y-2"
    >
      <label
        htmlFor="country"
        className="type-body-sm font-medium"
      >
        {ar ? "الدولة" : "Country"}
      </label>

      <Combobox
        id="country"
        options={ar ? COUNTRIES_AR : COUNTRIES_EN}
        value={value}
        onValueChange={setValue}
        placeholder={ar ? "اختر الدولة" : "Choose a country"}
        emptyLabel={ar ? "لا توجد نتائج" : "No matches"}
        isInvalid={invalid}
      />

      <p className="type-caption text-fg-muted">
        {ar ? "القيمة المحفوظة:" : "Saved value:"} {value || "—"}
      </p>
    </div>
  );
}

export const Playground: Story = {
  render: () => <Demo />,
};

export const Arabic: Story = {
  render: () => <Demo ar />,
};

export const Empty: Story = {
  render: () => <Demo initial="" />,
};

export const Invalid: Story = {
  render: () => <Demo invalid initial="" />,
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};
