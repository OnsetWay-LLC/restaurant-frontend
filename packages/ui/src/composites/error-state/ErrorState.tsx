import type {
  ReactNode,
} from "react";

import {
  CircleAlert,
  RotateCcw,
} from "lucide-react";

import {
  Button,
} from "../../components/button";

import {
  cn,
} from "../../lib/cn";

export interface ErrorStateProps {
  title: ReactNode;

  description?: ReactNode;

  retryLabel?: ReactNode;

  onRetry?: () => void;

  icon?: ReactNode;

  className?: string;
}

export function ErrorState({
  title,
  description,
  retryLabel,
  onRetry,
  icon,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        `
          flex
          flex-col
          items-center
          justify-center

          px-6
          py-12

          text-center
        `,
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="
          mb-4

          inline-flex
          size-12
          items-center
          justify-center

          rounded-full

          bg-danger/10

          text-danger
        "
      >
        {icon ?? (
          <CircleAlert
            className="size-6"
          />
        )}
      </div>

      <h2
        className="
          type-section-title
          font-semibold
          text-fg
        "
      >
        {title}
      </h2>

      {description && (
        <p
          className="
            mt-2
            max-w-md

            type-body

            text-fg-secondary
          "
        >
          {description}
        </p>
      )}

      {onRetry &&
        retryLabel && (
          <div className="mt-5">
            <Button
              variant="outline"
              onClick={
                onRetry
              }
            >
              <RotateCcw
                aria-hidden="true"
                className="size-4"
              />

              {retryLabel}
            </Button>
          </div>
        )}
    </div>
  );
}