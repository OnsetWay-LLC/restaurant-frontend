import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  RatingInput,
  RatingStars,
} from "./Rating";

const EN = ["Poor", "Fair", "Good", "Very good", "Excellent"];

const AR = ["ضعيف", "مقبول", "جيد", "جيد جدًا", "ممتاز"];

const meta = {
  title: "Composites/Rating",
  component: RatingInput,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    value: 0,
    onChange: () => undefined,
    labels: EN,
    emptyLabel: "Not scored",
    "aria-label": "Punctuality",
  },
} satisfies Meta<typeof RatingInput>;

export default meta;

type Story = StoryObj<typeof meta>;

function Interactive(props: Partial<Parameters<typeof RatingInput>[0]>) {
  const [
    value,
    setValue,
  ] =
    useState(props.value ?? 0);

  return (
    <RatingInput
      aria-label="Punctuality"
      labels={EN}
      emptyLabel="Not scored"
      {...props}
      value={value}
      onChange={setValue}
    />
  );
}

export const Pick: Story = {
  render: () => <Interactive />,
};

export const Chosen: Story = {
  render: () => <Interactive value={4} />,
};

export const Missing: Story = {
  render: () => <Interactive isInvalid />,
};

export const RTLArabic: Story = {
  render: () => (
    <div dir="rtl">
      <Interactive
        dir="rtl"
        labels={AR}
        emptyLabel="لم يُقيَّم"
        value={3}
      />
    </div>
  ),
};

export const Stars: Story = {
  render: () => (
    <div className="space-y-2">
      <RatingStars
        value={4.25}
        label="4.25 out of 5"
      />
      <RatingStars
        value={2.5}
        label="2.5 out of 5"
        size="md"
      />
      <div dir="rtl">
        <RatingStars
          value={3.75}
          label="3.75 من 5"
          size="md"
        />
      </div>
    </div>
  ),
};
