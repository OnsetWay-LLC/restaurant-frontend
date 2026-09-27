import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Building2,
  LayoutDashboard,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";

import {
  NavSectionHeader,
} from "../nav-section";

import {
  SidebarBackdrop,
} from "./SidebarBackdrop";

const meta = {
  title: "Composites/SidebarBackdrop",
  component: SidebarBackdrop,
  parameters: {
    layout: "fullscreen",
  },
  tags: ["autodocs"],
} satisfies Meta<typeof SidebarBackdrop>;

export default meta;

type Story = StoryObj<typeof meta>;

function Item({
  icon: Icon,
  label,
  active = false,
}: {
  icon: typeof Users;
  label: string;
  active?: boolean;
}) {
  return (
    <div
      className={`flex h-11 items-center gap-3 rounded-button px-3 type-body ${
        active ? "nav-item-active" : "text-sidebar-fg"
      }`}
    >
      <Icon aria-hidden="true" className="size-5" />
      {label}
    </div>
  );
}

/*
 * Glow + slow waves + the selected item
 * gradient (nav-item-active token utility)
 * and collapsible section headers.
 */
function DemoSidebar() {
  const [orgOpen, setOrgOpen] = useState(true);
  const [secOpen, setSecOpen] = useState(true);

  return (
    <div className="relative flex h-screen w-[17.5rem] flex-col border-e border-sidebar-border bg-sidebar-surface">
      <SidebarBackdrop />

      <div className="relative space-y-1 p-3 pt-24">
        <Item icon={LayoutDashboard} label="Dashboard" />

        <NavSectionHeader
          label="Organization"
          open={orgOpen}
          onToggle={() => setOrgOpen(!orgOpen)}
          controlsId="demo-org"
        />
        {orgOpen && (
          <div id="demo-org" className="space-y-1">
            <Item icon={Building2} label="Restaurant profile" />
            <Item icon={MapPin} label="Branches" active />
          </div>
        )}

        <NavSectionHeader
          label="Security"
          open={secOpen}
          onToggle={() => setSecOpen(!secOpen)}
          controlsId="demo-sec"
        />
        {secOpen && (
          <div id="demo-sec" className="space-y-1">
            <Item icon={Users} label="Users" />
            <Item icon={ShieldCheck} label="Roles & permissions" />
          </div>
        )}
      </div>
    </div>
  );
}

export const InSidebar: Story = {
  render: () => <DemoSidebar />,
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <DemoSidebar />,
};
