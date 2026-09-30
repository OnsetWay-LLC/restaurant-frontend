import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  ChefHat,
  ShoppingCart,
  UtensilsCrossed,
} from "lucide-react";

import {
  AppLaunchCard,
  AppLaunchGrid,
} from "./AppLaunchCard";

const APPS = [
  {
    code: "restaurant",
    icon: UtensilsCrossed,
    title: "Restaurant Management",
    description:
      "Manage operations, branches, inventory, employees, reports, and administration.",
  },
  {
    code: "pos",
    icon: ShoppingCart,
    title: "Point of Sale",
    description:
      "Handle sales, orders, payments, cashier operations, and daily transactions.",
  },
  {
    code: "kds",
    icon: ChefHat,
    title: "Kitchen Display",
    description:
      "Follow kitchen orders, preparation queues, stations, and order progress.",
  },
];

const meta = {
  title: "Composites/AppLaunchCard",
  component: AppLaunchCard,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    icon: ShoppingCart,
    title: "Point of Sale",
    description:
      "Handle sales, orders, payments, cashier operations, and daily transactions.",
    actionLabel: "Open Point of Sale",
    onOpen: () => {},
  },
} satisfies Meta<typeof AppLaunchCard>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Playground: Story = {
  render: (args) => (
    <div className="max-w-sm">
      <AppLaunchCard {...args} />
    </div>
  ),
};

function Grid({ count }: { count: number }) {
  const apps = APPS.slice(0, count);

  return (
    <AppLaunchGrid count={apps.length}>
      {apps.map((app) => (
        <AppLaunchCard
          key={app.code}
          icon={app.icon}
          title={app.title}
          description={app.description}
          actionLabel={`Open ${app.title}`}
          onOpen={() => {}}
        />
      ))}
    </AppLaunchGrid>
  );
}

/*
 * Two apps: two wide cards, centred.
 */
export const TwoApps: Story = {
  render: () => <Grid count={2} />,
};

/*
 * Three apps: 3 columns on desktop; on a
 * tablet the third card sits centred.
 */
export const ThreeApps: Story = {
  render: () => <Grid count={3} />,
};
