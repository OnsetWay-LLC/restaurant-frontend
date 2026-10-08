import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  HeroBanner,
} from "../hero-banner";

import {
  SectionCard,
} from "../section-card";

import {
  Timeline,
} from "./Timeline";

const meta = {
  title: "Composites/Timeline",
  component: Timeline,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    items: [
      { key: "1", time: "11:29 AM", title: "In", meta: "Main branch", tone: "success" },
      { key: "2", time: "11:30 AM", title: "Out", tone: "info" },
      { key: "3", time: "12:59 PM", title: "Break", tone: "warning" },
      { key: "4", time: "02:53 PM", title: "In (replaced)", tone: "success", struck: true },
    ],
  },
} satisfies Meta<typeof Timeline>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

/*
 * The «My account» dashboard pieces together.
 */
export const InCards: Story = {
  render: (args) => (
    <div className="grid max-w-4xl gap-5 md:grid-cols-2">
      <HeroBanner className="md:col-span-2">
        <div className="p-8">
          <p className="text-profile-fg-muted">Welcome back</p>
          <p className="text-[2rem] font-extrabold">Sara Nabil</p>
        </div>
      </HeroBanner>
      <SectionCard
        title="Today's punches"
        actions={<a href="#" className="type-caption text-brand-primary">See all</a>}
      >
        <Timeline {...args} />
      </SectionCard>
      <HeroBanner decoration="compact">
        <p className="p-6 text-[1.5rem] font-extrabold">Every day is a chance to make a better experience</p>
      </HeroBanner>
    </div>
  ),
};
