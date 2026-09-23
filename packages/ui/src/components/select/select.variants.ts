import { cva, type VariantProps } from "class-variance-authority";

export const selectTriggerVariants = cva(
  [
    "flex",
    "w-full",
    "items-center",
    "justify-between",
    "gap-2",

    "rounded-input",
    "border",
    "border-border",

    "bg-surface",
    "text-fg",

    "outline-none",

    "transition-colors",
    "duration-150",

    "focus:ring-2",
    "focus:ring-focus-ring",

    "disabled:cursor-not-allowed",
    "disabled:bg-disabled-bg",
    "disabled:text-disabled-fg",
  ],
  {
    variants: {
      size: {
        sm: "h-9 px-3 type-body-sm ",
        md: "h-10 px-3 type-body",
        lg: "h-12 px-4 type-body",
        touch: "h-14 px-4 type-body",
      },

      invalid: {
        true: ["border-danger", "focus:ring-danger"],

        false: [],
      },
    },

    defaultVariants: {
      size: "md",
      invalid: false,
    },
  },
);

export type SelectTriggerVariantProps = VariantProps<
  typeof selectTriggerVariants
>;
