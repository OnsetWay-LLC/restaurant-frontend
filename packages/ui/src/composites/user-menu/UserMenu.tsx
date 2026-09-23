import {
  Fragment,
  type ReactNode,
} from "react";

import * as DropdownMenuPrimitive
  from "@radix-ui/react-dropdown-menu";

import {
  ChevronDown,
} from "lucide-react";

import {
  Avatar,
} from "../../components/avatar";

import {
  Button,
} from "../../components/button";

import {
  cn,
} from "../../lib/cn";

export interface UserMenuItem {
  id: string;

  label: ReactNode;

  icon?: ReactNode;

  disabled?: boolean;

  destructive?: boolean;

  separatorBefore?: boolean;

  onSelect?: () => void;
}

export interface UserMenuProps {
  name: string;

  email?: string;

  avatarSrc?: string;

  items:
    UserMenuItem[];

  ariaLabel: string;

  dir?: "ltr" | "rtl";

  className?: string;
}

export function UserMenu({
  name,
  email,
  avatarSrc,
  items,
  ariaLabel,
  dir,
  className,
}: UserMenuProps) {
  return (
    <DropdownMenuPrimitive.Root
      dir={dir}
    >
      <DropdownMenuPrimitive.Trigger
        asChild
      >
        <Button
          variant="ghost"
          aria-label={
            ariaLabel
          }
          className={cn(
            `
              h-auto

              gap-2

              px-2
              py-1.5
            `,
            className,
          )}
        >
          <Avatar
            name={name}
            src={avatarSrc}
            size="sm"
          />

          <span
            className="
              hidden
              max-w-40
              truncate

              type-label

              sm:block
            "
          >
            {name}
          </span>

          <ChevronDown
            aria-hidden="true"
            className="
              size-4

              text-fg-muted
            "
          />
        </Button>
      </DropdownMenuPrimitive.Trigger>

      <DropdownMenuPrimitive.Portal>
        <DropdownMenuPrimitive.Content
          align="end"
          sideOffset={8}
          className="
            z-50

            min-w-56

            rounded-card

            border
            border-border

            bg-surface

            p-1

            text-fg

            shadow-lg
          "
        >
          <DropdownMenuPrimitive.Label
            className="
              px-3
              py-2
            "
          >
            <p
              className="
                type-label
                font-semibold
                text-fg
              "
            >
              {name}
            </p>

            {email && (
              <p
                className="
                  mt-0.5

                  type-caption

                  text-fg-muted
                "
              >
                {email}
              </p>
            )}
          </DropdownMenuPrimitive.Label>

          <DropdownMenuPrimitive.Separator
            className="
              my-1
              h-px
              bg-border
            "
          />

          {items.map(
            (item) => (
              <Fragment
                key={item.id}
              >
                {item.separatorBefore && (
                  <DropdownMenuPrimitive.Separator
                    className="
                      my-1
                      h-px
                      bg-border
                    "
                  />
                )}

                <DropdownMenuPrimitive.Item
                  disabled={
                    item.disabled
                  }
                  onSelect={() =>
                    item.onSelect?.()
                  }
                  className={cn(
                    `
                      flex

                      cursor-default
                      select-none

                      items-center
                      gap-2

                      rounded-button

                      px-3
                      py-2

                      type-body

                      outline-none

                      data-[highlighted]:bg-surface-muted

                      data-[disabled]:pointer-events-none
                      data-[disabled]:opacity-50
                    `,

                    item.destructive &&
                      `
                        text-danger

                        data-[highlighted]:bg-danger/10
                      `,
                  )}
                >
                  {item.icon && (
                    <span
                      aria-hidden="true"
                      className="
                        inline-flex
                        size-4

                        items-center
                        justify-center
                      "
                    >
                      {item.icon}
                    </span>
                  )}

                  <span>
                    {item.label}
                  </span>
                </DropdownMenuPrimitive.Item>
              </Fragment>
            ),
          )}
        </DropdownMenuPrimitive.Content>
      </DropdownMenuPrimitive.Portal>
    </DropdownMenuPrimitive.Root>
  );
}