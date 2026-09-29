import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Building2,
  CalendarClock,
  Clock,
  Coins,
  MapPin,
} from "lucide-react";

import {
  StatTile,
} from "../stat-tile";

import {
  EntityHero,
} from "./EntityHero";

const meta = {
  title: "Composites/EntityHero",
  component: EntityHero,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    icon: <Building2 />,
    titleLabel: "Restaurant name",
    title: "Onset Way Restaurant",
    subtitleLabel: "Legal name",
    subtitle: "Onset Restaurant Demo",
  },
} satisfies Meta<typeof EntityHero>;

export default meta;

type Story = StoryObj<typeof meta>;

const STATS = (
  <>
    <StatTile icon={<MapPin />} label="Country" value="Jordan" />
    <StatTile icon={<Coins />} label="Currency" value="Jordanian Dinar (JOD)" />
    <StatTile icon={<Clock />} label="Time zone" value="Asia / Amman (GMT+3)" valueDir="ltr" />
    <StatTile icon={<CalendarClock />} label="Last updated" value="Sep 20, 2026, 11:43 AM" />
  </>
);

/*
 * Restaurant profile summary.
 */
export const WithStats: Story = {
  args: {
    stats: STATS,
  },
};

/*
 * No subtitle (e.g. no legal name yet).
 */
export const TitleOnly: Story = {
  args: {
    subtitle: null,
  },
};

export const RTLArabic: Story = {
  globals: { locale: "ar" },
  args: {
    titleLabel: "اسم المطعم",
    title: "مطعم أونست واي",
    subtitleLabel: "الاسم القانوني",
    subtitle: "أونست للمطاعم",
    stats: (
      <>
        <StatTile icon={<MapPin />} label="الدولة" value="الأردن" />
        <StatTile icon={<Coins />} label="العملة" value="دينار أردني (JOD)" />
        <StatTile icon={<Clock />} label="المنطقة الزمنية" value="Asia / Amman (GMT+3)" valueDir="ltr" />
        <StatTile icon={<CalendarClock />} label="آخر تحديث" value="20 سبتمبر 2026" />
      </>
    ),
  },
};
