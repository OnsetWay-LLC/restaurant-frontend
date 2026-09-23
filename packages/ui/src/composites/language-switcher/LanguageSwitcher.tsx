import {
  Languages,
} from "lucide-react";

import {
  Select,
} from "../../components/select";

export interface LanguageOption {
  value: string;

  label: string;

  disabled?: boolean;
}


export interface LanguageSwitcherProps {
  languages:
    LanguageOption[];

  value?: string;

  defaultValue?: string;

  onValueChange?:
    (language: string) => void;

  ariaLabel: string;

  placeholder?: string;

  disabled?: boolean;

  dir?: "ltr" | "rtl";
  showIcon?: boolean;

size?:
  | "sm"
  | "md";
}

export function LanguageSwitcher({
  languages,
  value,
  defaultValue,
  onValueChange,
  ariaLabel,
  placeholder,
  disabled,
  dir,

  showIcon = true,
  size = "md",
}: LanguageSwitcherProps) {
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
  <Languages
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
            languages
          }
        />
      </div>
    </div>
  );
}