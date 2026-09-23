import {
  cva,
  type VariantProps,
} from "class-variance-authority";

const controlBaseClasses = [
  "w-full",

  "rounded-input",
  "border",
  "border-border",

  "bg-surface",
  "text-fg",

  "placeholder:text-fg-muted",

  "outline-none",

  "transition-colors",
  "duration-150",

  "focus:border-brand-primary",
  "focus:ring-2",
  "focus:ring-focus-ring",
  "focus:ring-offset-1",
  "focus:ring-offset-app-bg",

  "disabled:cursor-not-allowed",
  "disabled:border-disabled-bg",
  "disabled:bg-disabled-bg",
  "disabled:text-disabled-fg",
  "disabled:placeholder:text-disabled-fg",

  "read-only:bg-surface-muted",
] as const;

export const inputVariants = cva(
  controlBaseClasses,
  {
    variants: {
      size: {
        sm: [
          "h-8",
          "ps-3",
          "pe-3",
          "type-caption",
        ],

        md: [
          "h-10",
          "ps-3",
          "pe-3",
          "type-body",
        ],

        lg: [
          "h-12",
          "ps-4",
          "pe-4",
          "type-body",
        ],

        touch: [
          "h-14",
          "ps-4",
          "pe-4",
          "type-body",
        ],
      },

      invalid: {
        true: [
          "border-danger",
          "focus:border-danger",
          "focus:ring-danger",
        ],

        false: [],
      },
    },

    defaultVariants: {
      size: "md",
      invalid: false,
    },
  },
);

export const textareaVariants = cva(
  [
    ...controlBaseClasses,

    "resize-y",
  ],
  {
    variants: {
      size: {
        sm: [
          "min-h-20",
          "ps-3",
          "pe-3",
          "py-2",
          "type-caption",
        ],

        md: [
          "min-h-24",
          "ps-3",
          "pe-3",
          "py-2",
          "type-body",
        ],

        lg: [
          "min-h-32",
          "ps-4",
          "pe-4",
          "py-3",
          "type-body",
        ],

        touch: [
          "min-h-36",
          "ps-4",
          "pe-4",
          "py-3",
          "type-body",
        ],
      },

      invalid: {
        true: [
          "border-danger",
          "focus:border-danger",
          "focus:ring-danger",
        ],

        false: [],
      },
    },

    defaultVariants: {
      size: "md",
      invalid: false,
    },
  },
);

export type InputVariantProps =
  VariantProps<
    typeof inputVariants
  >;

export type TextareaVariantProps =
  VariantProps<
    typeof textareaVariants
  >;