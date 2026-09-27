import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  DescriptionItem,
  DescriptionList,
} from "./DescriptionList";

const meta = {
  title: "Composites/DescriptionList",
  component: DescriptionList,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    children: null,
  },
} satisfies Meta<typeof DescriptionList>;

export default meta;

type Story = StoryObj<typeof meta>;

function UserInfo({ columns }: { columns?: 1 | 2 }) {
  const { t } = useTranslation("common");

  return (
    <DescriptionList title="General information" columns={columns} className="max-w-3xl">
      <DescriptionItem
        label="Email"
        value="cashier@example.com"
        dir="ltr"
        copyValue="cashier@example.com"
        copyLabel={t("overlay.copy")}
        copiedLabel={t("overlay.copied")}
      />
      <DescriptionItem label="Phone" value={null} />
      <DescriptionItem label="Default branch" value="Abdoun (AB01)" />
      <DescriptionItem label="Language" value="" />
      <DescriptionItem label="Last sign-in" value="2 hours ago" />
      <DescriptionItem label="Created" value="10 Sep 2026" />
    </DescriptionList>
  );
}

/*
 * Empty values show a muted "—".
 */
export const TwoColumns: Story = {
  render: () => <UserInfo />,
};

export const OneColumn: Story = {
  render: () => <UserInfo columns={1} />,
};

/*
 * The email stays LTR inside the RTL page.
 */
export const RTLArabic: Story = {
  globals: { locale: "ar" },
  render: () => <UserInfo />,
};

export const Mobile: Story = {
  globals: { viewport: { value: "mobile1" } },
  render: () => <UserInfo />,
};
