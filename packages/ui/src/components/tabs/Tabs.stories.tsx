import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  KeyRound,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "./Tabs";

const meta = {
  title: "UI Primitives/Tabs",
  component: Tabs,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof Tabs>;

export default meta;

type Story = StoryObj<typeof meta>;

function Panel({ children }: { children: string }) {
  return (
    <div className="rounded-card border border-border bg-surface p-6 type-body text-fg-secondary">
      {children}
    </div>
  );
}

function UserTabs() {
  return (
    <Tabs defaultValue="general" dir={i18n.dir()} className="max-w-3xl">
      <TabsList aria-label="User sections">
        <TabsTrigger value="general" icon={<UserRound />}>
          General information
        </TabsTrigger>

        <TabsTrigger value="roles" icon={<ShieldCheck />} count={3}>
          Assigned roles
        </TabsTrigger>

        <TabsTrigger value="permissions" icon={<KeyRound />}>
          Effective permissions
        </TabsTrigger>

        <TabsTrigger value="disabled" disabled>
          Disabled
        </TabsTrigger>
      </TabsList>

      <TabsContent value="general">
        <Panel>Email, phone, default branch…</Panel>
      </TabsContent>

      <TabsContent value="roles">
        <Panel>Cashier · Abdoun — this content mounts only when the tab opens.</Panel>
      </TabsContent>

      <TabsContent value="permissions">
        <Panel>Grouped by module…</Panel>
      </TabsContent>
    </Tabs>
  );
}

/*
 * Arrow keys move between tabs.
 */
export const Default: Story = {
  render: () => <UserTabs />,
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <UserTabs />,
};

/*
 * Narrow screens: tabs scroll sideways.
 */
export const Mobile: Story = {
  globals: { viewport: { value: "mobile1" } },
  render: () => <UserTabs />,
};
