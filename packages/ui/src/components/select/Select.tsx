import type {
  ReactNode,
} from "react";

import * as SelectPrimitive
  from "@radix-ui/react-select";

import {
  Check,
  ChevronDown,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  selectTriggerVariants,
} from "./select.variants";

export interface SelectOption {
  value: string;
  label: ReactNode;
  disabled?: boolean;
}

export interface SelectProps {
  options: SelectOption[];

  value?: string;
  defaultValue?: string;

  onValueChange?: (
    value: string
  ) => void;

  placeholder?: ReactNode;

  size?:
    | "sm"
    | "md"
    | "lg"
    | "touch";

  isInvalid?: boolean;

  disabled?: boolean;
  required?: boolean;
  name?: string;
dir?: "ltr" | "rtl";
  "aria-label": string;
}

export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  size = "md",
  isInvalid = false,
  disabled = false,
  required = false,
  name,
   dir,
  "aria-label": ariaLabel,
}: SelectProps) {
  return (
    <SelectPrimitive.Root
      value={value}
      defaultValue={defaultValue}
      onValueChange={onValueChange}
      disabled={disabled}
      required={required}
      name={name}
       dir={dir}
    >
      <SelectPrimitive.Trigger
        aria-label={ariaLabel}
        aria-invalid={
          isInvalid || undefined
        }
       className={cn(
  selectTriggerVariants({
    size,
    invalid: isInvalid,
  }),
  `
    flex
    min-w-0
    items-center
    justify-between
    gap-2
    text-start
    whitespace-nowrap

    data-[placeholder]:text-fg-muted
  `,
)}
      >
       <span
  className="
    min-w-0
    flex-1
    truncate
    whitespace-nowrap
    text-start
  "
>
  <SelectPrimitive.Value
    placeholder={
      placeholder
    }
  />
</span>

        <SelectPrimitive.Icon asChild>
          <ChevronDown
            aria-hidden="true"
            className="
              size-4
              shrink-0
              text-fg-muted
            "
          />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>

      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="
            z-50
            min-w-[var(--radix-select-trigger-width)]
            overflow-hidden
            rounded-input
            border
            border-border
            bg-surface
            p-1
            text-fg
            shadow-lg
          "
        >
          <SelectPrimitive.Viewport>
            {options.map(
              (option) => (
                <SelectPrimitive.Item
                  key={option.value}
                  value={option.value}
                  disabled={
                    option.disabled
                  }
                  className="
                    relative
                    flex
                    cursor-default
                    select-none
                    items-center

                    rounded-button

                    py-2
                    ps-3
                    pe-9

                    type-body

                    outline-none

                    data-[highlighted]:bg-surface-muted
                    data-[disabled]:pointer-events-none
                    data-[disabled]:opacity-50
                  "
                >
                  <SelectPrimitive.ItemText>
                    {option.label}
                  </SelectPrimitive.ItemText>

                  <SelectPrimitive.ItemIndicator
                    className="
                      absolute
                      end-3
                      inline-flex
                      items-center
                    "
                  >
                    <Check
                      aria-hidden="true"
                      className="
                        size-4
                        text-brand-primary
                      "
                    />
                  </SelectPrimitive.ItemIndicator>
                </SelectPrimitive.Item>
              ),
            )}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}