import {
  useMemo,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  todayDay,
} from "../../../../lib/calendar-day";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  terminateSchema,
  toTerminateRequest,
  type TerminateFormValues,
} from "../contract-logic";

import {
  useTerminateContract,
} from "../contracts.queries";

import type {
  Contract,
} from "../contracts.types";

/*
 * ==========================================
 * END A CONTRACT EARLY
 * ==========================================
 *
 * POST /hr/contracts/:id/actions/terminate
 * (hr.contract.update, v1.0 §6)
 *
 * The day must fall inside the contract
 * (INVALID_TERMINATION_DATE); the reason is
 * required. Ending the contract doesn't end
 * the employment — that stays on the profile.
 */
export function TerminateContractSheet({
  contract,
  onOpenChange,
}: {
  contract: Contract;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const terminate =
    useTerminateContract();

  const today =
    todayDay();

  const schema =
    useMemo(
      () =>
        terminateSchema(contract),
      [contract],
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<TerminateFormValues>({
      schema,
      defaultValues: {
        date:
          contract.endDate && contract.endDate < today
            ? contract.endDate
            : today < contract.startDate
              ? contract.startDate
              : today,
        reason: "",
      },
      fieldCodes: {
        INVALID_TERMINATION_DATE:
          "date",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(
      async (values) => {
        await terminate.mutateAsync({
          contractId: contract.id,
          body: toTerminateRequest(
            values,
          ),
        });

        toast.success(
          t("contracts.terminate.success"),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("contracts.terminate.title")}
      description={t(
        "contracts.terminate.description",
        {
          from: formatDay(
            contract.startDate,
            locale,
          ),
          to: contract.endDate
            ? formatDay(
                contract.endDate,
                locale,
              )
            : t("contracts.openEnded"),
        },
      )}
      submitLabel={t("contracts.terminate.confirm")}
      submitVariant="destructive"
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="contract-termination-date"
        label={t("contracts.terminate.date")}
        required
        error={fieldErrorText(
          errors.date,
          t,
        )}
      >
        <Input
          id="contract-termination-date"
          type="date"
          min={contract.startDate}
          max={
            contract.endDate ??
            undefined
          }
          isInvalid={Boolean(
            errors.date,
          )}
          {...form.register(
            "date",
          )}
        />
      </FormField>

      <FormField
        id="contract-termination-reason"
        label={t("contracts.terminate.reason")}
        required
        error={fieldErrorText(
          errors.reason,
          t,
        )}
      >
        <Textarea
          id="contract-termination-reason"
          rows={3}
          maxLength={500}
          isInvalid={Boolean(
            errors.reason,
          )}
          {...form.register(
            "reason",
          )}
        />
      </FormField>

      <InfoBanner
        tone="neutral"
        title={t("contracts.terminate.employmentNote")}
      />
    </FormSheet>
  );
}
