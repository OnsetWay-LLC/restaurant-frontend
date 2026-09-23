import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  BranchSelector,
} from "./BranchSelector";

const branches = [
  {
    id: "main",
    name: "Main Branch",
  },
  {
    id: "west",
    name: "West Branch",
  },
  {
    id: "airport",
    name: "Airport Branch",
  },
];

const meta = {
  title:
    "Composite Components/BranchSelector",

  component:
    BranchSelector,

  parameters: {
    layout: "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    branches,
    ariaLabel:
      "Branch",
  },
} satisfies Meta<
  typeof BranchSelector
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

function BranchExample() {
  const { t, i18n } =
    useTranslation("common");

  return (
    <BranchSelector
      branches={
        branches
      }
      defaultValue="main"
      dir={
        i18n.dir()
      }
      ariaLabel={
        t(
          "composite.branch",
        )
      }
      placeholder={
        t(
          "composite.selectBranch",
        )
      }
    />
  );
}

export const Translated: Story = {
  render: () => (
    <BranchExample />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <BranchExample />
  ),
};