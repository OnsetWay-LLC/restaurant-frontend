import {
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Input,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  TEMPLATE_NAME_MAX,
  toTemplateRequest,
  type TransferFormValues,
} from "../transfer-logic";

import {
  useCreateTemplate,
} from "../transfers.queries";

/*
 * ==========================================
 * SAVE AS TEMPLATE
 * ==========================================
 *
 * POST /transfers/templates
 * (trf.transfer_template.create): the two
 * warehouses + every line (item, quantity,
 * unit) under a name, e.g. "Abdoun daily
 * supply". Batches / shelves are not kept.
 */
export function SaveTemplateDialog({
  values,
  onOpenChange,
}: {
  values: TransferFormValues;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const save =
    useCreateTemplate();

  const [
    name,
    setName,
  ] =
    useState("");

  const valid =
    values.lines.every(
      (line) =>
        line.itemId &&
        line.uomId &&
        Number(line.qty) > 0,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("transfers.templates.saveTitle")}
      description={t(
        "transfers.templates.saveDescription",
        {
          count:
            values.lines.length,
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "transfers.templates.saveConfirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmDisabled={
        !name.trim() ||
        !valid
      }
      onConfirm={async () => {
        await save.mutateAsync(
          toTemplateRequest(
            name,
            values,
          ),
        );

        toast.success(
          t("transfers.templates.saved", {
            name: name.trim(),
          }),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(
            error,
          );

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    >
      <FormField
        id="trf-template-name"
        label={t(
          "transfers.templates.name",
        )}
        required
        description={
          valid
            ? t(
                "transfers.templates.nameHint",
              )
            : t(
                "transfers.templates.fixLines",
              )
        }
      >
        <Input
          id="trf-template-name"
          autoFocus
          maxLength={TEMPLATE_NAME_MAX}
          value={name}
          placeholder={t(
            "transfers.templates.namePlaceholder",
          )}
          onChange={(event) =>
            setName(
              event.target.value,
            )
          }
        />
      </FormField>
    </ConfirmDialog>
  );
}
