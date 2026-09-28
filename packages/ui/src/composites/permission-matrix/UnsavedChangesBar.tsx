import type {
  ReactNode,
} from "react";

import {
  CircleDot,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  Button,
} from "../../components/button";

export interface UnsavedChangesBarProps {
  /*
   * "3 unsaved changes"
   */
  message: ReactNode;

  discardLabel: ReactNode;

  saveLabel: ReactNode;

  savingLabel?: ReactNode;

  onDiscard: () => void;

  onSave: () => void;

  isSaving?: boolean;

  className?: string;
}

/*
 * ==========================================
 * UNSAVED CHANGES BAR
 * ==========================================
 *
 * Sticks to the bottom of the page while an
 * editor has changes: what changed + Discard
 * / Save, always in reach on long pages.
 * Render it only when there are changes.
 */
export function UnsavedChangesBar({
  message,
  discardLabel,
  saveLabel,
  savingLabel,
  onDiscard,
  onSave,
  isSaving = false,
  className,
}: UnsavedChangesBarProps) {
  return (
    <div
      role="region"
      aria-live="polite"
      className={cn(
        `
          sticky
          bottom-4
          z-20
          flex
          flex-col
          gap-3
          rounded-card
          border
          border-brand-primary/40
          bg-surface
          px-4
          py-3
          shadow-lg
          animate-toast-in
          motion-reduce:animate-none
          sm:flex-row
          sm:items-center
          sm:justify-between
        `,
        className,
      )}
    >
      <p className="inline-flex items-center gap-2 type-body-sm font-medium text-fg">
        <CircleDot
          aria-hidden="true"
          className="size-4 text-brand-primary"
        />
        {message}
      </p>

      <div className="flex gap-2 sm:shrink-0">
        <Button
          variant="outline"
          className="flex-1 sm:flex-none"
          disabled={isSaving}
          onClick={onDiscard}
        >
          {discardLabel}
        </Button>

        <Button
          className="flex-1 sm:flex-none"
          isLoading={isSaving}
          loadingText={savingLabel}
          onClick={onSave}
        >
          {saveLabel}
        </Button>
      </div>
    </div>
  );
}
