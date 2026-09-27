import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  BrandSphere,
} from "./BrandSphere";

import {
  OnsetwayBrand,
} from "./OnsetwayBrand";

/*
 * Brand lockup review: proportions are driven
 * by one `size`. Switch theme (light/dark) and
 * language (Arabic RTL — the logo must not
 * mirror) from the toolbar.
 */
const meta = {
  title:
    "Brand/OnsetwayBrand",

  component:
    OnsetwayBrand,

  parameters: {
    layout:
      "centered",
  },

  tags: [
    "autodocs",
  ],

  args: {
    size:
      "5rem",

    animated:
      true,
  },
} satisfies Meta<typeof OnsetwayBrand>;

export default meta;

type Story =
  StoryObj<typeof meta>;

export const Default: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div
      style={{
        display: "grid",
        gap: "2rem",
        justifyItems: "start",
      }}
    >
      <OnsetwayBrand {...args} size="2.5rem" />
      <OnsetwayBrand {...args} size="3.5rem" />
      <OnsetwayBrand {...args} size="5rem" />
      <OnsetwayBrand {...args} size="7rem" />
    </div>
  ),
};

export const Still: Story = {
  args: {
    animated: false,
  },
};

export const SphereOnly: Story = {
  render: () => (
    <BrandSphere
      style={{
        width: "12rem",
        height: "12rem",
      }}
    />
  ),
};
