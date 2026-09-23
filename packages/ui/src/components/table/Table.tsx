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

          bg-surface-muted
        `,
        className,
      )}
      {...props}
    />
  );
}

export type TableBodyProps =
  ComponentPropsWithRef<"tbody">;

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
          divide-border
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

          hover:bg-surface-muted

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
          h-11

          px-4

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
          px-4
          py-3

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