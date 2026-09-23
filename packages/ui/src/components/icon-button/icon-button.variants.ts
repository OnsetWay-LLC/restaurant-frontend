import {
  cva,
  type VariantProps,
} from "class-variance-authority";

export const iconButtonSizeVariants = cva(
  [
    "shrink-0",
  ],
  {
    variants: {
      size: {
        sm: [
          "size-8",
        ],

        md: [
          "size-10",
        ],

        lg: [
          "size-12",
        ],

        touch: [
          "size-14",
        ],
      },
    },

    defaultVariants: {
      size: "md",
    },
  },
);

export type IconButtonSizeProps =
  VariantProps<
    typeof iconButtonSizeVariants
  >;