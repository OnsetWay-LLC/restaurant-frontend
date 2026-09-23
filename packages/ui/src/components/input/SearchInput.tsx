import {
  Search,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  Input,
  type InputProps,
} from "./Input";

export type SearchInputProps =
  Omit<
    InputProps,
    "type"
  >;

export function SearchInput({
  className,
  ...props
}: SearchInputProps) {
  return (
    <div className="relative w-full">
      <Search
        aria-hidden="true"
        className="
          pointer-events-none
          absolute
          start-3
          top-1/2
          size-4
          -translate-y-1/2
          text-fg-muted
        "
      />

      <Input
        type="search"
        className={cn(
          "ps-10",
          className,
        )}
        {...props}
      />
    </div>
  );
}