import {
  useState,
} from "react";

import type {
  Meta,
  StoryObj,
} from "@storybook/react-vite";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Pagination,
} from "./Pagination";

const meta = {
  title:
    "Composite Components/Pagination",

  component:
    Pagination,

  parameters: {
    layout: "padded",
  },

  tags: [
    "autodocs",
  ],

  args: {
    page: 1,
    pageCount: 10,
    onPageChange:
      () => {},
    previousLabel:
      "Previous",
    nextLabel:
      "Next",
    statusLabel:
      "Page 1 of 10",
    ariaLabel:
      "Pagination",
    getPageLabel:
      (page: number) =>
        `Go to page ${page}`,
  },
} satisfies Meta<
  typeof Pagination
>;

export default meta;

type Story =
  StoryObj<typeof meta>;

function PaginationExample() {
  const { t } =
    useTranslation("common");

  const [
    page,
    setPage,
  ] = useState(5);

  const pageCount = 20;

  return (
    <Pagination
      page={page}
      pageCount={
        pageCount
      }
      onPageChange={
        setPage
      }
      ariaLabel={
        t(
          "composite.pagination",
        )
      }
      previousLabel={
        t(
          "composite.previous",
        )
      }
      nextLabel={
        t(
          "composite.next",
        )
      }
      statusLabel={
        t(
          "composite.paginationStatus",
          {
            page,
            pageCount,
          },
        )
      }
      getPageLabel={(
        targetPage,
      ) =>
        t(
          "composite.goToPage",
          {
            page:
              targetPage,
          },
        )
      }
    />
  );
}

export const Translated: Story = {
  render: () => (
    <PaginationExample />
  ),
};

export const RTLArabic: Story = {
  globals: {
    locale: "ar",
  },

  render: () => (
    <PaginationExample />
  ),
};