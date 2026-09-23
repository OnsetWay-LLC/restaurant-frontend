import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  RadioGroup,
  RadioGroupItem,
} from "./RadioGroup";

const meta = {
  title:
    "UI Primitives/RadioGroup",

  component:
    RadioGroup,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],
} satisfies Meta<typeof RadioGroup>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {
  render: () => (
    <RadioGroup
      defaultValue="one"
      aria-label="Example options"
    >
      <label className="flex items-center gap-2">
        <RadioGroupItem
          value="one"
        />
        Option 1
      </label>

      <label className="flex items-center gap-2">
        <RadioGroupItem
          value="two"
        />
        Option 2
      </label>
    </RadioGroup>
  ),
};

function PaymentMethodStory() {
  const { t } =
    useTranslation("common");

  const options = [
    [
      "cash",
      t("ui.cash"),
    ],
    [
      "card",
      t("ui.card"),
    ],
    [
      "wallet",
      t("ui.wallet"),
    ],
  ] as const;

  return (
    <div className="w-72">
      <p
        className="
          mb-3
          type-label
          font-semibold
          text-fg
        "
      >
        {t("ui.paymentMethod")}
      </p>

      <RadioGroup
        defaultValue="cash"
        aria-label={
          t("ui.paymentMethod")
        }
      >
        {options.map(
          ([value, label]) => (
            <label
              key={value}
              className="
                flex
                cursor-pointer
                items-center
                gap-2
                type-body
                text-fg
              "
            >
              <RadioGroupItem
                value={value}
              />

              <span>
                {label}
              </span>
            </label>
          ),
        )}
      </RadioGroup>
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <PaymentMethodStory />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <PaymentMethodStory />
  ),
};