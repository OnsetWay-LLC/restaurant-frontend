import {
  Fragment,
  type ReactNode,
} from "react";

import * as DropdownMenuPrimitive
  from "@radix-ui/react-dropdown-menu";

import {
  MoreHorizontal,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

export interface RowActionItem {
  id: string;

  label: ReactNode;

  icon?: ReactNode;

  destructive?: boolean;

  disabled?: boolean;

  separatorBefore?: boolean;

  onSelect: () => void;
}

export interface RowActionsMenuProps {
  items: RowActionItem[];

  /*
   * e.g. "Actions for Abdoun".
   */
  label: string;

  dir?: "ltr" | "rtl";

  className?: string;
}

/*
 * ==========================================
 * ROW ACTIONS (⋯)
 * ==========================================
 *
 * One quiet button per table row instead of
 * several text buttons: keeps rows calm and
 * the actions one click away. Keyboard: Enter
 * / Space opens, arrows move, Esc closes.
 *
 * Non-modal, so an item can open a dialog or
 * a sheet right away (no stuck pointer lock).
 * Renders nothing when there are no items.
 */
export function RowActionsMenu({
  items,
  label,
  dir,
  className,
}: RowActionsMenuProps) {
  if (items.length === 0) {
    return null;
  }

  return (
    <DropdownMenuPrimitive.Root
      dir={dir}
      modal={false}
    >
      <DropdownMenuPrimitive.Trigger
        aria-label={label}
        title={label}
        onClick={(event) => event.stopPropagation()}
        className={cn(
          `
            inline-flex
            size-8
            shrink-0
            items-center
            justify-center
            rounded-button
            border
            border-border
            bg-surface
            text-fg-secondary
            shadow-xs
            transition-colors
            hover:border-brand-primary/40
            hover:bg-brand-soft
            hover:text-brand-primary
            focus-visible:outline-none
            focus-visible:ring-2
            focus-visible:ring-focus-ring
            data-[state=open]:border-brand-primary/50
            data-[state=open]:bg-brand-soft
            data-[state=open]:text-brand-primary
          `,
          className,
        )}
      >
        <MoreHorizontal
          aria-hidden="true"
          className="size-4"
        />
      </DropdownMenuPrimitive.Trigger>

      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align="end"
          sideOffset={6}
          onClick={(event) => event.stopPropagation()}
          className="
            z-50
            min-w-48
            rounded-card
            border
            border-border
            bg-surface
            p-1
            text-fg
            shadow-lg
            animate-toast-in
            motion-reduce:animate-none
          "
        >
          {items.map(
            (item) => (
              <Fragment key={item.id}>
                {item.separatorBefore && (
                  <DropdownMenuPrimitive.Separator className="my-1 h-px bg-border" />
                )}

                <DropdownMenuPrimitive.Item
                  disabled={item.disabled}
                  onSelect={() => item.onSelect()}
                  className={cn(
                    `
                      flex
                      cursor-default
                      select-none
                      items-center
                      gap-2.5
                      rounded-button
                      px-3
                      py-2
                      type-body-sm
                      outline-none
                      data-[highlighted]:bg-surface-muted
                      data-[disabled]:pointer-events-none
                      data-[disabled]:opacity-50
                    `,
                    item.destructive &&
                      "text-danger data-[highlighted]:bg-danger/10",
                  )}
                >
                  {item.icon && (
                    <span
                      aria-hidden="true"
                      className="inline-flex size-4 items-center justify-center [&>svg]:size-4"
                    >
                      {item.icon}
                    </span>
                  )}

                  <span className="truncate">{item.label}</span>
                </DropdownMenuPrimitive.Item>
              </Fragment>
            ),
          )}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}
