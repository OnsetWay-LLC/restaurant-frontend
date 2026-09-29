import {
  useState,
} from "react";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  cn,
} from "../../lib/cn";

export const avatarVariants = cva(
  [
    "inline-flex",
    "shrink-0",
    "items-center",
    "justify-center",

    "overflow-hidden",

    "rounded-full",

    "bg-brand-soft",

    "ring-1",
    "ring-inset",
    "ring-brand-primary/20",

    "font-semibold",
    "text-brand-secondary",
    "dark:text-brand-primary",
  ],
  {
    variants: {
      size: {
        sm: [
          "size-8",
          "type-caption",
        ],

        md: [
          "size-10",
          "type-label",
        ],

        lg: [
          "size-12",
          "type-body",
        ],

        touch: [
          "size-14",
          "type-body",
        ],
      },
    },

    defaultVariants: {
      size: "md",
    },
  },
);

export interface AvatarProps
  extends VariantProps<
    typeof avatarVariants
  > {
  name: string;

  src?: string;

  alt?: string;

  className?: string;
}

function getInitials(
  name: string,
) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(
      (part) =>
        part.charAt(0),
    )
    .join("")
    .toUpperCase();
}

export function Avatar({
  name,
  src,
  alt = name,
  size,
  className,
}: AvatarProps) {
  const [
    failed,
    setFailed,
  ] = useState(false);

  const showImage =
    Boolean(src) && !failed;

  return (
    <span
      className={cn(
        avatarVariants({
          size,
        }),
        className,
      )}
    >
      {showImage ? (
        <img
          src={src}
          alt={alt}
          className="
            size-full
            object-cover
          "
          onError={() =>
            setFailed(true)
          }
        />
      ) : (
        <span
          role="img"
          aria-label={name}
        >
          {getInitials(name)}
        </span>
      )}
    </span>
  );
}