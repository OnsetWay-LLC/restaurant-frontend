import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Select,
} from "../../components/select";

import {
  Switch,
} from "../../components/switch";

import {
  FilterBar,
} from "./FilterBar";

const meta = {
  title:
    "Composite Components/FilterBar",

  component:
    FilterBar,

  parameters: {
    layout: "padded",
  },
args: {
  children: (
    <div>
      Filter controls
    </div>
  ),
},
  tags: [
    "autodocs",
  ],
} satisfies Meta<
  typeof FilterBar
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

function TranslatedFilterBar() {
  const { t } =
    useTranslation("common");

  return (
    <FilterBar
      label={
        t(
          "composite.filters",
        )
      }
      ariaLabel={
        t(
          "composite.filters",
        )
      }
      activeCount={2}
      clearLabel={
        t(
          "composite.clearFilters",
        )
      }
      onClear={() => {}}
    >
      <div className="w-52">
        <Select
          aria-label={
            t("ui.status")
          }
          placeholder={
            t(
              "ui.chooseOption",
            )
          }
          options={[
            {
              value:
                "active",
              label:
                t(
                  "ui.active",
                ),
            },
            {
              value:
                "pending",
              label:
                t(
                  "ui.pending",
                ),
            },
          ]}
        />
      </div>

      <label
        className="
          flex
          items-center
          gap-2
          type-body
          text-fg
        "
      >
        <Switch />

        {t(
          "ui.notifications",
        )}
      </label>
    </FilterBar>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedFilterBar />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedFilterBar />
  ),
};