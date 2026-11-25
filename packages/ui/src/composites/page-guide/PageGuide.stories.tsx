import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  PageHeader,
} from "../page-header";

import {
  PageGuide,
} from "./PageGuide";

const meta = {
  title:
    "Composite Components/PageGuide",

  component:
    PageGuide,

  parameters: {
    layout: "padded",
  },
} satisfies Meta<typeof PageGuide>;

export default meta;

type Story =
  StoryObj<typeof meta>;

/*
 * The (?) button beside a page title; click it
 * to open the guide.
 */
export const InPageHeader: Story = {
  args: {
    title: "Suppliers guide",
    intro: "Manage who you buy from: their details, agreed prices and status.",
    flows: [
      {
        id: "create",
        title: "Add a new supplier",
        steps: [
          "Click “New supplier” at the top of the page.",
          "Type the supplier's name. It's the only required field.",
          "Add the phone and email.",
          "Click “Add supplier”.",
        ],
        result: "The supplier shows in the list as “Active”.",
      },
      {
        id: "status",
        title: "Stop or blacklist a supplier",
        steps: [
          "Click “…” on the supplier's row.",
          "Choose “Stop” or “Blacklist”.",
        ],
      },
    ],
    tips: [
      "Search by name, number, phone or tax number.",
    ],
    labels: {
      open: "Guide",
      close: "Close",
      flows: "What you can do here",
      tips: "Tips",
      result: "Result:",
    },
  },

  render: (args) => (
    <PageHeader
      title="Suppliers"
      description="Who you buy from."
      guide={<PageGuide {...args} />}
    />
  ),
};
