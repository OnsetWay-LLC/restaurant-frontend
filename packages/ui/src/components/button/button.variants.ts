import { cva, type VariantProps } from "class-variance-authority";

export const buttonVariants = cva(
  [
    "inline-flex",
    "items-center",
    "justify-center",
    "gap-2",
    "whitespace-nowrap",

    "font-medium",

    "transition-colors",
    "duration-150",

    "outline-none",

    "focus-visible:ring-2",
    "focus-visible:ring-focus-ring",
    "focus-visible:ring-offset-2",
    "focus-visible:ring-offset-app-bg",

    "disabled:pointer-events-none",
    "disabled:bg-disabled-bg",
    "disabled:text-disabled-fg",
    "disabled:border-disabled-bg",
  ],
  {
    variants: {
      variant: {
        primary: [
          "border",
          "border-transparent",
          "bg-action-primary",
          "text-action-primary-fg",
          "hover:bg-action-primary-hover",
          "active:bg-action-primary-active",
        ],

        secondary: [
          "border",
          "border-transparent",
          "bg-action-secondary",
          "text-action-secondary-fg",
          "hover:bg-action-secondary-hover",
          "active:bg-action-secondary-active",
        ],

        inverted: [
          "border",
          "border-transparent",
          "bg-action-inverted",
          "text-action-inverted-fg",
          "hover:bg-action-inverted-hover",
          "active:bg-action-inverted-active",
        ],

        outline: [
          "border",
          "border-brand-primary",
          "bg-transparent",
          "text-brand-secondary",
          "hover:bg-brand-soft",
          "active:bg-surface-muted",
        ],

        ghost: [
          "border",
          "border-transparent",
          "bg-transparent",
          "text-fg",
          "hover:bg-surface-muted",
          "active:bg-brand-soft",
        ],

        destructive: [
          "border",
          "border-transparent",
          "bg-action-danger",
          "text-action-danger-fg",
          "hover:bg-action-danger-hover",
          "active:bg-action-danger-active",
        ],

        /*
         * A serious action that isn't the main
         * one on the screen (sign out
         * everywhere).
         */
        "destructive-outline": [
          "border",
          "border-danger",
          "bg-transparent",
          "text-danger",
          "hover:bg-danger/8",
          "active:bg-danger/12",
        ],
      },

      size: {
        sm: ["h-8", "rounded-button", "px-3", "type-caption"],

        md: ["h-10", "rounded-button", "px-4", "type-label"],

        lg: ["h-12", "rounded-button", "px-5", "type-body"],

        touch: ["h-14", "rounded-button", "px-6", "type-body"],

        icon: ["size-10", "rounded-button", "p-0"],
      },
    },

    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export type ButtonVariantProps = VariantProps<typeof buttonVariants>;
