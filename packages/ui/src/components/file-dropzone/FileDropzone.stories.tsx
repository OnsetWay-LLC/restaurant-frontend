import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useState,
} from "react";

import {
  FileDropzone,
} from "./FileDropzone";

const meta = {
  title: "UI Primitives/FileDropzone",
  component: FileDropzone,
  parameters: {
    layout: "padded",
  },
  tags: ["autodocs"],
  args: {
    file: null,
    onFileChange: () => undefined,
    accept: ".pdf,.jpg,.jpeg,.png",
    title: "Drop a file here or choose one",
    hint: "PDF, JPG or PNG · up to 10 MB",
    removeLabel: "Remove file",
  },
} satisfies Meta<typeof FileDropzone>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Empty: Story = {
  render: (args) => {
    const [file, setFile] = useState<File | null>(null);

    return (
      <FileDropzone
        {...args}
        file={file}
        onFileChange={setFile}
      />
    );
  },
};

export const Chosen: Story = {
  args: {
    file: new File(["%PDF-1.4"], "passport-sara.pdf", { type: "application/pdf" }),
  },
};

export const Invalid: Story = {
  args: {
    error: "Only PDF, JPG or PNG files.",
  },
};
