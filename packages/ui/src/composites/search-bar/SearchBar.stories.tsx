import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  SearchBar,
} from "./SearchBar";

const meta = {
  title:
    "Composite Components/SearchBar",

  component:
    SearchBar,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
  args: {
  value:
    "",

  onValueChange:
    () => {},

  searchLabel:
    "Search",

  clearLabel:
    "Clear search",

  placeholder:
    "Search...",
},
} satisfies Meta<
  typeof SearchBar
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

function SearchExample() {
  const { t } =
    useTranslation("common");

  const [
    value,
    setValue,
  ] = useState("");

  return (
    <div className="w-96">
      <SearchBar
        value={value}
        onValueChange={
          setValue
        }
        placeholder={
          t(
            "composite.searchPlaceholder",
          )
        }
        searchLabel={
          t(
            "composite.searchLabel",
          )
        }
        clearLabel={
          t(
            "composite.clearSearch",
          )
        }
      />
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <SearchExample />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <SearchExample />
  ),
};