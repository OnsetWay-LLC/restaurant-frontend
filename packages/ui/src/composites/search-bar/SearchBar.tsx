import type {
  FormEvent,
} from "react";

import {
  X,
} from "lucide-react";

import {
  IconButton,
} from "../../components/icon-button";

import {
  SearchInput,
} from "../../components/input";

import {
  cn,
} from "../../lib/cn";

export interface SearchBarProps {
  value: string;

  onValueChange:
    (value: string) => void;

  onSubmit?:
    (value: string) => void;

  placeholder?: string;

  searchLabel: string;

  clearLabel: string;

  size?:
    | "sm"
    | "md"
    | "lg"
    | "touch";

  disabled?: boolean;

  className?: string;
}

export function SearchBar({
  value,
  onValueChange,
  onSubmit,
  placeholder,
  searchLabel,
  clearLabel,
  size = "md",
  disabled = false,
  className,
}: SearchBarProps) {
  function handleSubmit(
    event:
      FormEvent<HTMLFormElement>,
  ) {
    event.preventDefault();

    onSubmit?.(value);
  }

  return (
    <form
      role="search"
      onSubmit={
        handleSubmit
      }
      className={cn(
        "w-full",
        className,
      )}
    >
      <div className="relative">
        <SearchInput
          value={value}
          size={size}
          disabled={disabled}
          placeholder={
            placeholder
          }
          aria-label={
            searchLabel
          }
          className={cn(
            value && "pe-12",

            "[&::-webkit-search-cancel-button]:appearance-none",
          )}
          onChange={(
            event,
          ) =>
            onValueChange(
              event.target.value,
            )
          }
        />

        {value && !disabled && (
          <div
            className="
              absolute
              end-1
              top-1/2
              -translate-y-1/2
            "
          >
            <IconButton
              size="sm"
              variant="ghost"
              type="button"
              icon={
                <X className="size-4" />
              }
              aria-label={
                clearLabel
              }
              onClick={() =>
                onValueChange("")
              }
            />
          </div>
        )}
      </div>
    </form>
  );
}