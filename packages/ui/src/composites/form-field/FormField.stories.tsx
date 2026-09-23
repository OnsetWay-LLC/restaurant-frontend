import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Input,
} from "../../components/input";

import {
  FormField,
} from "./FormField";

const meta = {
  title:
    "Composite Components/FormField",

  component:
    FormField,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    id:
      "storybook-email",

    label:
      "Email",

    children: (
      <Input
        type="email"
        placeholder="name@example.com"
      />
    ),
  },
} satisfies Meta<typeof FormField>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {
  args: {
    id: "email-basic",

    label: "Email",

    children: (
      <Input
        type="email"
        placeholder="name@example.com"
      />
    ),
  },
};

export const Required: Story = {
  args: {
    id: "email-required",

    label: "Email",

    required: true,

    children: (
      <Input
        type="email"
        placeholder="name@example.com"
      />
    ),
  },
};

export const WithDescription: Story = {
  args: {
    id: "email-description",

    label: "Email",

    description:
      "We will use this email for notifications.",

    children: (
      <Input
        type="email"
        placeholder="name@example.com"
      />
    ),
  },
};

export const WithError: Story = {
  args: {
    id: "email-error",

    label: "Email",

    error:
      "Enter a valid email address.",

    children: (
      <Input
        type="email"
        defaultValue="wrong-email"
      />
    ),
  },
};

function TranslatedFormField() {
  const { t } =
    useTranslation("common");

  return (
    <div className="w-80">
      <FormField
        id="translated-email"
        label={
          t("composite.email")
        }
        description={
          t(
            "composite.emailHelp",
          )
        }
        required
      >
        <Input
          type="email"
          placeholder={
            t(
              "composite.emailPlaceholder",
            )
          }
        />
      </FormField>
    </div>
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedFormField />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedFormField />
  ),
};