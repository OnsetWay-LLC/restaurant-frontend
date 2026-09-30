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

const UNITS: ComboboxOption[] = [
  { value: "kg", label: "Kilogram", description: "kg", group: "Weight" },
  { value: "g", label: "Gram", description: "g", group: "Weight" },
  { value: "l", label: "Liter", description: "L", group: "Volume" },
  { value: "ml", label: "Milliliter", description: "mL", group: "Volume" },
  { value: "pc", label: "Piece", description: "pc", group: "Count" },
];

function GroupedDemo() {
  const [value, setValue] = useState("kg");

  return (
    <Combobox
      aria-label="Base unit"
      options={UNITS}
      value={value}
      onValueChange={setValue}
      placeholder="Choose a unit"
      emptyLabel="No matches"
    />
  );
}

/*
 * Units under their category, with the
 * symbol as a second line.
 */
export const Grouped: Story = {
  render: () => <GroupedDemo />,
};

const ITEMS = ["Basmati rice", "Olive oil", "Sugar", "Chicken breast", "Tomatoes"];

function RemoteDemo() {
  const [value, setValue] = useState("");
  const [options, setOptions] = useState<ComboboxOption[]>([]);
  const [loading, setLoading] = useState(false);

  return (
    <Combobox
      aria-label="Item"
      options={options}
      value={value}
      onValueChange={setValue}
      onQueryChange={(query) => {
        setLoading(true);
        setTimeout(() => {
          setOptions(
            ITEMS.filter((name) => name.toLowerCase().includes(query.toLowerCase())).map(
              (name) => ({
                value: name,
                label: name,
                description: name.slice(0, 3).toUpperCase() + "-001",
              }),
            ),
          );
          setLoading(false);
        }, 500);
      }}
      isLoading={loading}
      loadingLabel="Searching…"
      selectedLabel={value}
      placeholder="Search items"
      emptyLabel="No items found"
    />
  );
}

/*
 * Server search: the list comes back from
 * the API as people type.
 */
export const RemoteSearch: Story = {
  render: () => <RemoteDemo />,
};

export const Disabled: Story = {
  args: {
    disabled: true,
  },
};
