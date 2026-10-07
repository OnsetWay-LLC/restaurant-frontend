import type {
  ReactNode,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Box,
  Package,
  PackageOpen,
} from "lucide-react";

import {
  Badge,
} from "../../components/badge";

import {
  IconTile,
} from "../../components/icon-tile";

import {
  TreeList,
} from "./TreeList";

function Row({
  icon,
  title,
  hint,
}: {
  icon: ReactNode;
  title: string;
  hint: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <IconTile icon={icon} size="sm" />
      <div className="min-w-0">
        <p className="truncate type-body-sm font-semibold text-fg">{title}</p>
        <p className="truncate type-caption text-fg-muted">{hint}</p>
      </div>
    </div>
  );
}

const meta = {
  title: "Composites/TreeList",
  component: TreeList,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    "aria-label": "Units of Cola",
    nodes: [
      {
        id: "piece",
        parentId: null,
        emphasis: true,
        content: <Row icon={<PackageOpen />} title="Piece" hint="Base unit" />,
        aside: <Badge variant="primary">Base</Badge>,
      },
      {
        id: "box",
        parentId: "piece",
        content: <Row icon={<Package />} title="Box" hint="1 box = 24 pieces" />,
        aside: <Badge>Issue</Badge>,
      },
      {
        id: "carton",
        parentId: "box",
        content: <Row icon={<Box />} title="Carton" hint="1 carton = 10 boxes = 240 pieces" />,
        aside: <Badge variant="success">Purchase</Badge>,
      },
    ],
  },
} satisfies Meta<typeof TreeList>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <div className="max-w-xl">
      <TreeList {...args} />
    </div>
  ),
};

export const RightToLeft: Story = {
  render: (args) => (
    <div dir="rtl" className="max-w-xl">
      <TreeList {...args} />
    </div>
  ),
};

/*
 * A chart of accounts: › folds a branch.
 * Level 2 and deeper start folded.
 */
const ACCOUNTS: [string, string | null, string][] = [
  ["1", null, "1 · Assets"],
  ["11", "1", "11 · Current assets"],
  ["1101", "11", "1101 · Cash"],
  ["1102", "11", "1102 · Bank"],
  ["2", null, "2 · Liabilities"],
  ["21", "2", "21 · Current liabilities"],
  ["2101", "21", "2101 · Suppliers"],
];

export const Collapsible: Story = {
  args: {
    "aria-label": "Chart of accounts",
    nodes: ACCOUNTS.map(([id, parentId, title]) => ({
      id,
      parentId,
      content: <p className="type-body-sm font-semibold text-fg">{title}</p>,
    })),
    collapsible: {
      defaultExpandedDepth: 1,
      expandLabel: (node) => `Show accounts under ${node.id}`,
      collapseLabel: (node) => `Hide accounts under ${node.id}`,
    },
  },
  render: (args) => (
    <div className="max-w-xl">
      <TreeList {...args} />
    </div>
  ),
};
