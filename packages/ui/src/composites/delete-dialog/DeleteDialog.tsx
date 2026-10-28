import type {
  ReactNode,
} from "react";

import {
  Archive,
  CircleAlert,
  Trash2,
} from "lucide-react";

import {
  ConfirmDialog,
} from "../confirm-dialog";

export interface DeleteBlocker {
  id: string;

  /*
   * "2 warehouses are in this branch".
   */
  label: ReactNode;

  /*
   * Optional link / button to fix it.
   */
  action?: ReactNode;
}

export interface DeleteDialogProps {
  open: boolean;

  onOpenChange: (open: boolean) => void;

  title: ReactNode;

  description: ReactNode;

  /*
   * What may happen (the Backend decides):
   * removed for good when never used,
   * archived when it has history.
   */
  outcomes?: {
    deleted: ReactNode;
    archived: ReactNode;
  };

  /*
   * Why it can't be deleted now (from a 409).
   * Non-empty → confirm is disabled.
   */
  blockers?: readonly DeleteBlocker[];

  blockersTitle?: ReactNode;

  cancelLabel: ReactNode;

  confirmLabel: ReactNode;

  confirmLoadingLabel?: ReactNode;

  onConfirm: () => void | Promise<void>;

  onConfirmError?: (error: unknown) => void;
}

/*
 * ==========================================
 * DELETE DIALOG
 * ==========================================
 *
 * One way to delete anything:
 *
 *   Delete "Khalda store"?
 *   ┌───────────────────────────────────────┐
 *   │ 🗑  Never used → removed for good       │
 *   │ 📦 Has history → archived: hidden from │
 *   │    lists, still in old records         │
 *   └───────────────────────────────────────┘
 *
 * When the server says it is still in use,
 * the dialog stays open and lists why, each
 * with a way to fix it.
 */
export function DeleteDialog({
  open,
  onOpenChange,
  title,
  description,
  outcomes,
  blockers = [],
  blockersTitle,
  cancelLabel,
  confirmLabel,
  confirmLoadingLabel,
  onConfirm,
  onConfirmError,
}: DeleteDialogProps) {
  const blocked = blockers.length > 0;

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      cancelLabel={cancelLabel}
      confirmLabel={confirmLabel}
      confirmLoadingLabel={confirmLoadingLabel}
      confirmVariant="destructive"
      confirmDisabled={blocked}
      onConfirm={onConfirm}
      onConfirmError={onConfirmError}
    >
      {blocked ? (
        <div
          role="alert"
          className="rounded-input border border-warning/25 bg-warning/10 px-4 py-3"
        >
          <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
            <CircleAlert
              aria-hidden="true"
              className="size-4 shrink-0 text-warning"
            />
            {blockersTitle}
          </p>
          <ul className="mt-2 space-y-2">
            {blockers.map((blocker) => (
              <li
                key={blocker.id}
                className="flex flex-wrap items-center justify-between gap-2 type-body-sm text-fg-secondary"
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="size-1.5 shrink-0 rounded-full bg-warning"
                  />
                  {blocker.label}
                </span>
                {blocker.action}
              </li>
            ))}
          </ul>
        </div>
      ) : outcomes ? (
        <ul className="space-y-2 rounded-input border border-border bg-surface-muted px-4 py-3">
          <li className="flex items-start gap-2 type-body-sm text-fg-secondary">
            <Trash2
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-danger"
            />
            <span>{outcomes.deleted}</span>
          </li>
          <li className="flex items-start gap-2 type-body-sm text-fg-secondary">
            <Archive
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-fg-muted"
            />
            <span>{outcomes.archived}</span>
          </li>
        </ul>
      ) : null}
    </ConfirmDialog>
  );
}
