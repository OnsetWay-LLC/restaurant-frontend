import {
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
} from "lucide-react";

import {
  Button,
} from "../../components/button";

import {
  IconButton,
} from "../../components/icon-button";

import {
  cn,
} from "../../lib/cn";

type PaginationItem =
  | number
  | "start-ellipsis"
  | "end-ellipsis";

function getPaginationItems(
  page: number,
  pageCount: number,
): PaginationItem[] {
  if (pageCount <= 7) {
    return Array.from(
      {
        length:
          pageCount,
      },
      (_, index) =>
        index + 1,
    );
  }

  if (page <= 4) {
    return [
      1,
      2,
      3,
      4,
      5,
      "end-ellipsis",
      pageCount,
    ];
  }

  if (
    page >=
    pageCount - 3
  ) {
    return [
      1,
      "start-ellipsis",
      pageCount - 4,
      pageCount - 3,
      pageCount - 2,
      pageCount - 1,
      pageCount,
    ];
  }

  return [
    1,
    "start-ellipsis",
    page - 1,
    page,
    page + 1,
    "end-ellipsis",
    pageCount,
  ];
}

export interface PaginationProps {
  page: number;

  pageCount: number;

  onPageChange:
    (page: number) => void;

  previousLabel: string;

  nextLabel: string;

  statusLabel: string;

  getPageLabel:
    (page: number) => string;

  ariaLabel: string;

  className?: string;
}

export function Pagination({
  page,
  pageCount,
  onPageChange,
  previousLabel,
  nextLabel,
  statusLabel,
  getPageLabel,
  ariaLabel,
  className,
}: PaginationProps) {
  if (pageCount <= 1) {
    return null;
  }

  const currentPage =
    Math.min(
      Math.max(
        page,
        1,
      ),
      pageCount,
    );

  const items =
    getPaginationItems(
      currentPage,
      pageCount,
    );

  return (
    <nav
      aria-label={
        ariaLabel
      }
      className={cn(
        `
          flex
          flex-wrap
          items-center
          justify-between
          gap-4
        `,
        className,
      )}
    >
      <p
        className="
          type-caption
          text-fg-muted
        "
      >
        {statusLabel}
      </p>

      <div
        className="
          flex
          items-center
          gap-1
        "
      >
        <IconButton
          size="sm"
          variant="outline"
          aria-label={
            previousLabel
          }
          disabled={
            currentPage <= 1
          }
          icon={
            <ChevronLeft
              className="
                size-4
                rtl:rotate-180
              "
            />
          }
          onClick={() =>
            onPageChange(
              currentPage - 1,
            )
          }
        />

        {items.map(
          (
            item,
            index,
          ) => {
            if (
              typeof item !==
              "number"
            ) {
              return (
                <span
                  key={`${item}-${index}`}
                  aria-hidden="true"
                  className="
                    inline-flex
                    size-8
                    items-center
                    justify-center

                    text-fg-muted
                  "
                >
                  <MoreHorizontal
                    className="size-4"
                  />
                </span>
              );
            }

            const isCurrent =
              item ===
              currentPage;

            return (
              <Button
                key={item}
                size="sm"
                variant={
                  isCurrent
                    ? "primary"
                    : "ghost"
                }
                aria-current={
                  isCurrent
                    ? "page"
                    : undefined
                }
                aria-label={
                  getPageLabel(
                    item,
                  )
                }
                onClick={() =>
                  onPageChange(
                    item,
                  )
                }
                className="
                  min-w-8
                  px-2
                "
              >
                {item}
              </Button>
            );
          },
        )}

        <IconButton
          size="sm"
          variant="outline"
          aria-label={
            nextLabel
          }
          disabled={
            currentPage >=
            pageCount
          }
          icon={
            <ChevronRight
              className="
                size-4
                rtl:rotate-180
              "
            />
          }
          onClick={() =>
            onPageChange(
              currentPage + 1,
            )
          }
        />
      </div>
    </nav>
  );
}