import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  RequirementChecklist,
} from "./RequirementChecklist";

const meta = {
  title: "UI Primitives/RequirementChecklist",
  component: RequirementChecklist,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="max-w-sm">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RequirementChecklist>;

export default meta;

type Story = StoryObj<typeof meta>;

export const PartlyMet: Story = {
  args: {
    title: "Password must include",
    items: [
      { key: "length", label: "At least 8 characters", passed: true },
      { key: "upper", label: "An uppercase letter", passed: true },
      { key: "lower", label: "A lowercase letter", passed: false },
      { key: "number", label: "A number", passed: false },
      { key: "symbol", label: "A symbol", passed: false },
    ],
  },
};

export const Arabic: Story = {
  decorators: [
    (Story) => (
      <div dir="rtl">
        <Story />
      </div>
    ),
  ],
  args: {
    title: "يجب أن تحتوي كلمة المرور على",
    items: [
      { key: "length", label: "8 أحرف على الأقل", passed: true },
      { key: "upper", label: "حرف كبير", passed: false },
      { key: "lower", label: "حرف صغير", passed: true },
      { key: "number", label: "رقم", passed: true },
      { key: "symbol", label: "رمز", passed: false },
    ],
  },
};
