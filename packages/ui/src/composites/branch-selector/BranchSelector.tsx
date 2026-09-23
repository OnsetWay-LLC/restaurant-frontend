import {
  Building2,
} from "lucide-react";

import {
  Select,
} from "../../components/select";

export interface BranchOption {
  id: string;

  name: string;

  disabled?: boolean;
}

export interface BranchSelectorProps {
  branches:
    BranchOption[];

  value?: string;

  defaultValue?: string;

  onValueChange?:
    (branchId: string) => void;

  ariaLabel:
    string;

  placeholder?: string;

  disabled?: boolean;

  dir?:
    "ltr"
    | "rtl";

  showIcon?: boolean;

  size?:
    | "sm"
    | "md";
}

export function BranchSelector({
  branches,
  value,
  defaultValue,
  onValueChange,
  ariaLabel,
  placeholder,
  disabled,
  dir,

  showIcon = true,
size = "md",
}: BranchSelectorProps) {
  return (
    <div
  className="
    flex
    min-w-0
    w-full
    items-center
    gap-2
  "
>
    {showIcon && (
  <Building2
    aria-hidden="true"
    className="
      size-4
      shrink-0
      text-fg-muted
    "
  />
)}

      <div
  className="
    min-w-0
    flex-1
  "
>
        <Select
        size={
  size
}
          value={value}
          defaultValue={
            defaultValue
          }
          onValueChange={
            onValueChange
          }
          aria-label={
            ariaLabel
          }
          placeholder={
            placeholder
          }
          disabled={
            disabled
          }
          dir={dir}
          options={
            branches.map(
              (
                branch,
              ) => ({
                value:
                  branch.id,

                label:
                  branch.name,

                disabled:
                  branch.disabled,
              }),
            )
          }
        />
      </div>
    </div>
  );
}