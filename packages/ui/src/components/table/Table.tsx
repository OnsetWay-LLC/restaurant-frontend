import type {
  ComponentPropsWithRef,
} from "react";

import {
  cn,
} from "../../lib/cn";

export type TableProps =
  ComponentPropsWithRef<"table">;

export function Table({
  className,
  ref,
  ...props
}: TableProps) {
  return (
    <div
      className="
        relative
        w-full
        overflow-x-auto
      "
    >
      <table
        ref={ref}
        className={cn(
          `
            w-full
            border-collapse

            type-body
            text-fg
          `,
          className,
        )}
        {...props}
      />
    </div>
  );
}

export type TableHeaderProps =
  ComponentPropsWithRef<"thead">;

export function TableHeader({
  className,
  ref,
  ...props
}: TableHeaderProps) {
  return (
    <thead
      ref={ref}
      className={cn(
        `
          border-b
          border-border

          bg-table-header
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableBodyProps =
  ComponentPropsWithRef<"tbody">;

/*
 * Body rows: hairline dividers, a warm
 * brand tint on hover and a thin brand bar
 * on the row's start edge (flips in RTL).
 */
export function TableBody({
  className,
  ref,
  ...props
}: TableBodyProps) {
  return (
    <tbody
      ref={ref}
      className={cn(
        `
          divide-y
          divide-table-divider

          [&>tr:hover]:bg-table-row-hover

          [&>tr>td:first-child]:relative
          [&>tr>td:first-child]:before:absolute
          [&>tr>td:first-child]:before:inset-y-0
          [&>tr>td:first-child]:before:start-0
          [&>tr>td:first-child]:before:w-[3px]
          [&>tr>td:first-child]:before:bg-brand-primary
          [&>tr>td:first-child]:before:opacity-0
          [&>tr>td:first-child]:before:transition-opacity
          [&>tr>td:first-child]:before:content-['']
          [&>tr:hover>td:first-child]:before:opacity-100
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableFooterProps =
  ComponentPropsWithRef<"tfoot">;

export function TableFooter({
  className,
  ref,
  ...props
}: TableFooterProps) {
  return (
    <tfoot
      ref={ref}
      className={cn(
        `
          border-t
          border-border
          bg-surface-muted
          font-medium
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableRowProps =
  ComponentPropsWithRef<"tr">;

export function TableRow({
  className,
  ref,
  ...props
}: TableRowProps) {
  return (
    <tr
      ref={ref}
      className={cn(
        `
          transition-colors

          data-[state=selected]:bg-brand-soft
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableHeadProps =
  ComponentPropsWithRef<"th">;

export function TableHead({
  className,
  ref,
  ...props
}: TableHeadProps) {
  return (
    <th
      ref={ref}
      className={cn(
        `
          h-12

          px-5

          text-start

          type-label
          font-semibold

          text-fg-secondary

          whitespace-nowrap
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableCellProps =
  ComponentPropsWithRef<"td">;

export function TableCell({
  className,
  ref,
  ...props
}: TableCellProps) {
  return (
    <td
      ref={ref}
      className={cn(
        `
          px-5
          py-3.5

          text-start

          align-middle
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableCaptionProps =
  ComponentPropsWithRef<"caption">;

export function TableCaption({
  className,
  ref,
  ...props
}: TableCaptionProps) {
  return (
    <caption
      ref={ref}
      className={cn(
        `
          mt-3

          type-caption

          text-fg-muted
        `,
        className,
      )}
      {...props}
    />
  );
}