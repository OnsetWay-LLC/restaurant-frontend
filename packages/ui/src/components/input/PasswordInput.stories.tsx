import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  Copy,
  Wand2,
} from "lucide-react";

import {
  IconButton,
} from "../icon-button";

import {
  PasswordInput,
} from "./PasswordInput";

const meta = {
  title: "UI Primitives/PasswordInput",
  component: PasswordInput,
  parameters: {
    layout: "centered",
  },
  tags: ["autodocs"],
  args: {
    showLabel: "Show password",
    hideLabel: "Hide password",
    placeholder: "••••••••",
  },
  decorators: [
    (Story) => (
      <div className="w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof PasswordInput>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Invalid: Story = {
  args: {
    isInvalid: true,
    defaultValue: "short",
  },
};

export const Disabled: Story = {
  args: {
    disabled: true,
    defaultValue: "Secret@123",
  },
};

function WithActionsDemo() {
  const [value, setValue] = useState("");
  const [revealed, setRevealed] = useState(false);

  return (
    <PasswordInput
      showLabel="Show password"
      hideLabel="Hide password"
      value={value}
      onChange={(event) => setValue(event.target.value)}
      revealed={revealed}
      onRevealedChange={setRevealed}
      actions={[
        <IconButton
          key="generate"
          size="sm"
          aria-label="Generate"
          icon={<Wand2 aria-hidden="true" />}
          onClick={() => {
            setValue("Xk7#pQ2m!Lw9");
            setRevealed(true);
          }}
        />,
        <IconButton
          key="copy"
          size="sm"
          aria-label="Copy"
          icon={<Copy aria-hidden="true" />}
          onClick={() => void navigator.clipboard?.writeText(value)}
        />,
      ]}
    />
  );
}

export const WithGenerateAndCopy: Story = {
  render: () => <WithActionsDemo />,
};

export const Arabic: Story = {
  args: {
    showLabel: "إظهار كلمة المرور",
    hideLabel: "إخفاء كلمة المرور",
  },
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
};
