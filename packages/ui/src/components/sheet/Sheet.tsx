import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import * as DialogPrimitive
  from "@radix-ui/react-dialog";

import {
  cva,
  type VariantProps,
} from "class-variance-authority";

import {
  X,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  Button,
} from "../button";

import {
  isOpenComboboxTarget,
} from "../combobox";

/*
 * ==========================================
 * SHEET
 * ==========================================
 *
 * A side panel for forms and details that
 * keeps the page behind it in place.
 *
 * - slides in from the inline END (right in
 *   LTR, left in RTL) so it never covers the
 *   sidebar
 * - full screen on phones
 * - focus trapped inside, Esc closes, focus
 *   returns to the opener (Radix Dialog)
 * - optional "unsaved changes" guard
 *
 * <Sheet open={open} onOpenChange={setOpen}>
 *   <SheetContent title="Add branch" closeLabel="Close">
 *     <SheetBody>…fields…</SheetBody>
 *     <SheetFooter>…buttons…</SheetFooter>
 *   </SheetContent>
 * </Sheet>
 */
interface SheetContextValue {
  requestClose: () => void;
}

const SheetContext =
  createContext<SheetContextValue | null>(null);

/*
 * Close from inside the content (e.g. a
 * Cancel button) through the same guard as
 * Esc / outside click / X.
 */
const SheetGuardedCloseContext =
  createContext<(() => void) | null>(null);

export function useSheetClose(): () => void {
  const close = useContext(SheetGuardedCloseContext);

  if (!close) {
    throw new Error("useSheetClose must be used inside <SheetContent>.");
  }

  return close;
}

export interface SheetProps {
  children: ReactNode;

  open?: boolean;

  defaultOpen?: boolean;

  onOpenChange?: (open: boolean) => void;
}

export function Sheet({
  children,
  open,
  defaultOpen = false,
  onOpenChange,
}: SheetProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);

  const isControlled = open !== undefined;

  const currentOpen = isControlled ? open : internalOpen;

  function setOpen(nextOpen: boolean) {
    if (!isControlled) {
      setInternalOpen(nextOpen);
    }

    onOpenChange?.(nextOpen);
  }

  return (
    <SheetContext.Provider
      value={{
        requestClose: () => setOpen(false),
      }}
    >
      <DialogPrimitive.Root open={currentOpen} onOpenChange={setOpen}>
        {children}
      </DialogPrimitive.Root>
    </SheetContext.Provider>
  );
}

export const SheetTrigger = DialogPrimitive.Trigger;

export const SheetClose = DialogPrimitive.Close;

export const sheetContentVariants = cva(
  [
    "fixed",
    "inset-y-0",
    "end-0",
    "z-50",
    "flex",
    "w-full",
    "flex-col",
    "bg-surface",
    "shadow-2xl",
    "outline-none",
    "sm:border-s",
    "sm:border-border",
    "[--slide-from:100%]",
    "rtl:[--slide-from:-100%]",
    "data-[state=open]:animate-sheet-in",
    "data-[state=closed]:animate-sheet-out",
    "motion-reduce:animate-none",
  ],
  {
    variants: {
      size: {
        sm: "sm:max-w-[25rem]",
        md: "sm:max-w-[32.5rem]",
        lg: "sm:max-w-[45rem]",
      },
    },
    defaultVariants: {
      size: "md",
    },
  },
);

/*
 * Texts for the "unsaved changes" guard.
 * When `isDirty` is true, Esc / outside click
 * / the close button ask before closing.
 */
export interface SheetDirtyGuard {
  isDirty: boolean;
  title: ReactNode;
  description: ReactNode;
  discardLabel: ReactNode;
  keepEditingLabel: ReactNode;
}

export interface SheetContentProps
  extends VariantProps<typeof sheetContentVariants> {
  title: ReactNode;

  description?: ReactNode;

  /*
   * Accessible name of the X button.
   */
  closeLabel: string;

  children: ReactNode;

  dirtyGuard?: SheetDirtyGuard;

  /*
   * Blocks closing entirely (e.g. while
   * saving).
   */
  preventClose?: boolean;

  className?: string;
}

export function SheetContent({
  title,
  description,
  closeLabel,
  children,
  dirtyGuard,
  preventClose = false,
  size,
  className,
}: SheetContentProps) {
  const context = useContext(SheetContext);

  const [confirmOpen, setConfirmOpen] = useState(false);

  /*
   * Returns true when the close must be
   * stopped (and asks, if it is because of
   * unsaved changes).
   */
  function shouldBlockClose(): boolean {
    if (preventClose) {
      return true;
    }

    if (dirtyGuard?.isDirty) {
      setConfirmOpen(true);
      return true;
    }

    return false;
  }

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        className="
          fixed
          inset-0
          z-50
          bg-neutral/50
          backdrop-blur-[2px]
          data-[state=open]:animate-overlay-in
          data-[state=closed]:animate-overlay-out
          motion-reduce:animate-none
        "
      />

      <DialogPrimitive.Content
        className={cn(sheetContentVariants({ size }), className)}
        onEscapeKeyDown={(event) => {
          /*
           * Esc closes an open list (e.g. a
           * Combobox) first, not the sheet.
           */
          if (
            isOpenComboboxTarget(event.target) ||
            shouldBlockClose()
          ) {
            event.preventDefault();
          }
        }}
        /*
         * Only a click outside closes the sheet.
         * Focus leaving it (into a sheet opened
         * from inside it, e.g. «New stock item»
         * from a recipe) must not: it used to
         * pop the unsaved-changes question over
         * the inner sheet and lock it.
         */
        onPointerDownOutside={(event) => {
          if (shouldBlockClose()) {
            event.preventDefault();
          }
        }}
        onFocusOutside={(event) => {
          event.preventDefault();
        }}
      >
        {/* Header */}
        <div
          className="
            flex
            shrink-0
            items-start
            gap-4
            border-b
            border-border
            px-6
            py-5
          "
        >
          <div className="min-w-0 flex-1">
            <DialogPrimitive.Title
              className="
                type-section-title
                font-semibold
                text-fg
              "
            >
              {title}
            </DialogPrimitive.Title>

            {description ? (
              <DialogPrimitive.Description
                className="
                  mt-1
                  type-body-sm
                  text-fg-secondary
                "
              >
                {description}
              </DialogPrimitive.Description>
            ) : (
              <DialogPrimitive.Description className="sr-only">
                {title}
              </DialogPrimitive.Description>
            )}
          </div>

          <button
            type="button"
            aria-label={closeLabel}
            onClick={() => {
              if (!shouldBlockClose()) {
                context?.requestClose();
              }
            }}
            className="
              -me-2
              -mt-1
              inline-flex
              size-9
              shrink-0
              items-center
              justify-center
              rounded-button
              text-fg-secondary
              transition-colors
              hover:bg-surface-muted
              hover:text-fg
              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring
            "
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>

        <SheetGuardedCloseContext.Provider
          value={() => {
            if (!shouldBlockClose()) {
              context?.requestClose();
            }
          }}
        >
          {children}
        </SheetGuardedCloseContext.Provider>

        {/* Unsaved changes */}
        {dirtyGuard && (
          <DialogPrimitive.Root open={confirmOpen} onOpenChange={setConfirmOpen}>
            <DialogPrimitive.Portal>
              <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-neutral/40" />

              <DialogPrimitive.Content
                role="alertdialog"
                className="
                  fixed
                  left-1/2
                  top-1/2
                  z-[60]
                  w-[calc(100%-2rem)]
                  max-w-sm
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
                  {dirtyGuard.title}
                </DialogPrimitive.Title>

                <DialogPrimitive.Description
                  className="
                    mt-2
                    type-body
                    text-fg-secondary
                  "
                >
                  {dirtyGuard.description}
                </DialogPrimitive.Description>

                <div className="mt-6 flex flex-wrap justify-end gap-2">
                  <Button
                    variant="outline"
                    onClick={() => setConfirmOpen(false)}
                  >
                    {dirtyGuard.keepEditingLabel}
                  </Button>

                  <Button
                    variant="destructive"
                    onClick={() => {
                      setConfirmOpen(false);
                      context?.requestClose();
                    }}
                  >
                    {dirtyGuard.discardLabel}
                  </Button>
                </div>
              </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
          </DialogPrimitive.Root>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

/*
 * Scrollable middle part.
 */
export function SheetBody({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("min-h-0 flex-1 overflow-y-auto px-6 py-5", className)}>
      {children}
    </div>
  );
}

/*
 * Sticky bottom bar (Cancel / Save).
 */
export function SheetFooter({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-border bg-surface px-6 py-4",
        className,
      )}
    >
      {children}
    </div>
  );
}
