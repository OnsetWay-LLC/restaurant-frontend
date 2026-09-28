import {
  useState,
  type ReactElement,
  type ReactNode,
} from "react";

import * as DialogPrimitive
  from "@radix-ui/react-dialog";

import {
  Button,
  type ButtonProps,
} from "../../components/button";

export interface ConfirmDialogProps {
  /*
   * Omit for a dialog opened from code
   * (controlled with open / onOpenChange).
   */
  trigger?: ReactElement;

  title: ReactNode;

  description: ReactNode;

  cancelLabel: ReactNode;

  confirmLabel: ReactNode;

  confirmLoadingLabel?:
    ReactNode;

  onConfirm:
    () =>
      | void
      | Promise<void>;

  onConfirmError?:
    (error: unknown) => void;

  confirmVariant?:
    ButtonProps["variant"];

  confirmDisabled?: boolean;

  open?: boolean;

  defaultOpen?: boolean;

  onOpenChange?:
    (open: boolean) => void;

  /*
   * Extra content under the description
   * (e.g. a summary of what will change).
   */
  children?: ReactNode;
}

export function ConfirmDialog({
  trigger,
  title,
  description,
  cancelLabel,
  confirmLabel,
  confirmLoadingLabel,
  onConfirm,
  onConfirmError,
  confirmVariant =
    "destructive",
  confirmDisabled = false,
  open,
  defaultOpen = false,
  onOpenChange,
  children,
}: ConfirmDialogProps) {
  const [
    internalOpen,
    setInternalOpen,
  ] = useState(
    defaultOpen,
  );

  const [
    isConfirming,
    setIsConfirming,
  ] = useState(false);

  const isControlled =
    open !== undefined;

  const currentOpen =
    isControlled
      ? open
      : internalOpen;

  function setOpen(
    nextOpen: boolean,
  ) {
    if (!isControlled) {
      setInternalOpen(
        nextOpen,
      );
    }

    onOpenChange?.(
      nextOpen,
    );
  }

  async function handleConfirm() {
    if (
      isConfirming ||
      confirmDisabled
    ) {
      return;
    }

    setIsConfirming(true);

    try {
      await onConfirm();

      setOpen(false);
    } catch (error) {
      onConfirmError?.(
        error,
      );
    } finally {
      setIsConfirming(false);
    }
  }

  return (
    <DialogPrimitive.Root
      open={currentOpen}
      onOpenChange={
        setOpen
      }
    >
      {trigger && (
        <DialogPrimitive.Trigger
          asChild
        >
          {trigger}
        </DialogPrimitive.Trigger>
      )}

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className="
            fixed
            inset-0
            z-50

            bg-neutral/50

            backdrop-blur-[2px]
          "
        />

        <DialogPrimitive.Content
          onEscapeKeyDown={(
            event,
          ) => {
            if (
              isConfirming
            ) {
              event.preventDefault();
            }
          }}
          onPointerDownOutside={(
            event,
          ) => {
            if (
              isConfirming
            ) {
              event.preventDefault();
            }
          }}
          className="
            fixed

            left-1/2
            top-1/2

            z-50

            w-[calc(100%-2rem)]
            max-w-md

            -translate-x-1/2
            -translate-y-1/2

            rounded-dialog

            border
            border-border

            bg-surface

            p-6

            shadow-xl

            outline-none
          "
        >
          <DialogPrimitive.Title
            className="
              type-section-title
              font-semibold
              text-fg
            "
          >
            {title}
          </DialogPrimitive.Title>

          <DialogPrimitive.Description
            className="
              mt-2

              type-body

              text-fg-secondary
            "
          >
            {description}
          </DialogPrimitive.Description>

          {children && (
            <div className="mt-4">
              {children}
            </div>
          )}

          <div
            className="
              mt-6

              flex
              flex-wrap
              justify-end
              gap-2
            "
          >
            <DialogPrimitive.Close
              asChild
            >
              <Button
                variant="outline"
                disabled={
                  isConfirming
                }
              >
                {cancelLabel}
              </Button>
            </DialogPrimitive.Close>

            <Button
              variant={
                confirmVariant
              }
              disabled={
                confirmDisabled
              }
              isLoading={
                isConfirming
              }
              loadingText={
                confirmLoadingLabel
              }
              onClick={() => {
                void handleConfirm();
              }}
            >
              {confirmLabel}
            </Button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}