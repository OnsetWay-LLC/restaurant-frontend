import type {
  ReactNode,
} from "react";

import {
  createSortedRowModel,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  useTable,
  type ColumnDef,
  type RowData,
} from "@tanstack/react-table";

import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
} from "lucide-react";

import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../../components/table";

import {
  cn,
} from "../../lib/cn";

/*
 * TanStack Table v9
 *
 * Features are opt-in.
 *
 * حالياً DataTable تحتاج:
 * - Core table behavior -> موجود تلقائياً
 * - Sorting -> نفعله هنا
 *
 * لا نفعّل Column Visibility حالياً،
 * لذلك نستخدم:
 * table.getAllLeafColumns()
 * row.getAllCells()
 */
export const dataTableFeatures =
  tableFeatures({
    rowSortingFeature,

    sortedRowModel:
      createSortedRowModel(),

    sortFns: {
      alphanumeric:
        sortFn_alphanumeric,

      text:
        sortFn_text,

      datetime:
        sortFn_datetime,
    },
  });

/*
 * TanStack v9 تقيد TData بـ RowData.
 *
 * هذا الـtype يخفي تفاصيل TanStack features
 * عن باقي المشروع.
 */
export type DataTableColumnDef<
  TData extends RowData,
> = ColumnDef<
  typeof dataTableFeatures,
  TData
>;

export interface DataTableProps<
  TData extends RowData,
> {
  data: TData[];

  columns:
    DataTableColumnDef<TData>[];

  caption?: ReactNode;

  emptyContent?: ReactNode;

  enableSorting?: boolean;

  className?: string;
}

export function DataTable<
  TData extends RowData,
>({
  data,
  columns,
  caption,
  emptyContent,
  enableSorting = true,
  className,
}: DataTableProps<TData>) {
  /*
   * v9:
   *
   * useTable بدل useReactTable.
   *
   * Core row model موجود تلقائياً.
   *
   * ما نحتاج:
   * getCoreRowModel()
   *
   * وما نحتاج selector مخصص حالياً،
   * لأن default selector يشترك بكل
   * registered table state.
   */
  const table =
    useTable({
      features:
        dataTableFeatures,

      data,

      columns,

      enableSorting,
    });

  /*
   * Sorting feature رح تعدل row model
   * لما المستخدم يعمل sort.
   */
  const rows =
    table
      .getRowModel()
      .rows;

  /*
   * ما عندنا columnVisibilityFeature حالياً.
   *
   * لذلك نستخدم Core API:
   * getAllLeafColumns()
   *
   * وليس:
   * getVisibleLeafColumns()
   */
  const columnsCount =
    table
      .getAllLeafColumns()
      .length;

  return (
    <div
      className={cn(
        `
          overflow-hidden

          rounded-card

          border
          border-border

          bg-surface
        `,
        className,
      )}
    >
      <Table>
        {caption && (
          <TableCaption>
            {caption}
          </TableCaption>
        )}

        <TableHeader>
          {table
            .getHeaderGroups()
            .map(
              (
                headerGroup,
              ) => (
                <TableRow
                  key={
                    headerGroup.id
                  }
                >
                  {headerGroup.headers.map(
                    (
                      header,
                    ) => {
                      const sorted =
                        header.column.getIsSorted();

                      const canSort =
                        enableSorting &&
                        header.column.getCanSort();

                      return (
                        <TableHead
                          key={
                            header.id
                          }
                          aria-sort={
                            sorted ===
                            "asc"
                              ? "ascending"
                              : sorted ===
                                  "desc"
                                ? "descending"
                                : undefined
                          }
                        >
                          {header.isPlaceholder ? (
                            null
                          ) : canSort ? (
                            <button
                              type="button"
                              className="
                                inline-flex
                                items-center
                                gap-2

                                rounded-button

                                font-semibold

                                transition-colors
                                hover:text-fg

                                outline-none

                                focus-visible:ring-2
                                focus-visible:ring-focus-ring
                                focus-visible:ring-offset-2
                                focus-visible:ring-offset-app-bg
                              "
                              onClick={
                                header.column.getToggleSortingHandler()
                              }
                            >
                              <table.FlexRender
                                header={
                                  header
                                }
                              />

                              {sorted ===
                              "asc" ? (
                                <ArrowUp
                                  aria-hidden="true"
                                  className="size-3.5 text-brand-primary"
                                />
                              ) : sorted ===
                                "desc" ? (
                                <ArrowDown
                                  aria-hidden="true"
                                  className="size-3.5 text-brand-primary"
                                />
                              ) : (
                                <ArrowUpDown
                                  aria-hidden="true"
                                  className="
                                    size-3.5
                                    text-fg-muted
                                  "
                                />
                              )}
                            </button>
                          ) : (
                            <table.FlexRender
                              header={
                                header
                              }
                            />
                          )}
                        </TableHead>
                      );
                    },
                  )}
                </TableRow>
              ),
            )}
        </TableHeader>

        <TableBody>
          {rows.length > 0 ? (
            rows.map(
              (row) => (
                <TableRow
                  key={row.id}
                >
                  {/*
                   * Core API:
                   *
                   * getAllCells()
                   *
                   * وليس getVisibleCells()
                   * لأن Column Visibility
                   * غير مفعلة حالياً.
                   */}
                  {row
                    .getAllCells()
                    .map(
                      (
                        cell,
                      ) => (
                        <TableCell
                          key={
                            cell.id
                          }
                        >
                          <table.FlexRender
                            cell={
                              cell
                            }
                          />
                        </TableCell>
                      ),
                    )}
                </TableRow>
              ),
            )
          ) : (
            <TableRow>
              <TableCell
                colSpan={
                  columnsCount
                }
                className="p-0"
              >
                {emptyContent ??
                  null}
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}