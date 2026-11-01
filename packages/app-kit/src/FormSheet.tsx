import type {
  BaseSyntheticEvent,
  ReactNode,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  useSheetClose,
} from "@onsetway/ui";

import type {
  FormAlert,
} from "./server-errors";

import {
  FormAlertBox,
} from "./FormAlertBox";

export interface FormSheetProps {
  open: boolean;

  onOpenChange: (open: boolean) => void;

  title: ReactNode;

  description?: ReactNode;

  /*
   * From useServerForm().submit(save).
   */
  onSubmit: (event?: BaseSyntheticEvent) => Promise<void>;

  submitLabel: ReactNode;

  /*
   * "destructive" for suspend / terminate.
   */
  submitVariant?: "primary" | "destructive";

  /*
   * e.g. an edit form with nothing changed.
   */
  submitDisabled?: boolean;

  isSubmitting: boolean;

  /*
   * Asks before closing with unsaved changes.
   */
  isDirty: boolean;

  alert?: FormAlert | null;

  size?: "sm" | "md" | "lg";

  children: ReactNode;
}

/*
 * ==========================================
 * FORM SHEET
 * ==========================================
 *
 * Side panel + form in one: header, fields
 * (scrolling), sticky Cancel / Save, top
 * alert for Backend errors, and the unsaved
 * changes guard. Screens only write fields.
 */
export function FormSheet({
  open,
  onOpenChange,
  title,
  description,
  onSubmit,
  submitLabel,
  submitVariant = "primary",
  submitDisabled = false,
  isSubmitting,
  isDirty,
  alert = null,
  size,
  children,
}: FormSheetProps) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size={size}
        title={title}
        description={description}
        closeLabel={t("overlay.close")}
        preventClose={isSubmitting}
        dirtyGuard={{
          isDirty,
          title: t("overlay.unsavedTitle"),
          description: t("overlay.unsavedDescription"),
          discardLabel: t("overlay.discard"),
          keepEditingLabel: t("overlay.keepEditing"),
        }}
      >
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            void onSubmit(event);
          }}
          className="
            flex
            min-h-0
            flex-1
            flex-col
          "
        >
          <SheetBody className="space-y-5">
            <FormAlertBox alert={alert} />

            {children}
          </SheetBody>

          <SheetFooter>
            <CancelButton
              disabled={isSubmitting}
              label={t("overlay.cancel")}
            />

            <Button
              type="submit"
              variant={submitVariant}
              disabled={submitDisabled}
              isLoading={isSubmitting}
              loadingText={t("overlay.saving")}
            >
              {submitLabel}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

/*
 * Cancel goes through the unsaved-changes
 * guard, like Esc and the X button.
 */
function CancelButton({
  disabled,
  label,
}: {
  disabled: boolean;
  label: string;
}) {
  const close =
    useSheetClose();

  return (
    <Button
      type="button"
      variant="outline"
      disabled={disabled}
      onClick={close}
    >
      {label}
    </Button>
  );
}
