import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Plus,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "../../components/button";

import {
  Input,
} from "../../components/input";

import {
  PageHeader,
} from "./PageHeader";

const meta = {
  title:
    "Composite Components/PageHeader",

  component:
    PageHeader,

  parameters: {
    layout: "padded",
  },

  tags: [
    "autodocs",
  ],

  args: {
    title: "Team members",
  },
} satisfies Meta<typeof PageHeader>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Basic: Story = {
  args: {
    title: "Team members",
  },
};

export const WithDescription: Story = {
  args: {
    title: "Team members",
    description:
      "Manage users and their access.",
  },
};

function TranslatedHeader() {
  const { t } =
    useTranslation("common");

  return (
    <PageHeader
      title={
        t(
          "composite.pageTitle",
        )
      }
      description={
        t(
          "composite.pageDescription",
        )
      }
      actions={
        <Button>
          <Plus
            aria-hidden="true"
            className="size-4"
          />

          {t(
            "composite.primaryAction",
          )}
        </Button>
      }
    />
  );
}

export const Translated: Story = {
  render: () => (
    <TranslatedHeader />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <TranslatedHeader />
  ),
};

/*
 * Every button kind on the primary-coloured
 * box, plus a field (it keeps the page
 * colours).
 */
export const AllActions: Story = {
  args: {
    title: "Suppliers",
    description: "Who you buy from. Each supplier has its own payables account.",
    eyebrow: "Purchasing",
    actions: (
      <>
        <Input
          aria-label="Search"
          placeholder="Search"
          className="w-40"
        />
        <Button variant="ghost">Suspend</Button>
        <Button variant="destructive-outline">Delete</Button>
        <Button variant="outline">Edit</Button>
        <Button variant="secondary">Export</Button>
        <Button>
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          New supplier
        </Button>
      </>
    ),
  },
};
