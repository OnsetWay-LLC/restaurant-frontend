import {
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useCreateHandover,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  handoverBody,
  handoverProblems,
  type HandoverValues,
} from "./pos-logic";

import {
  StaffPicker,
} from "./pos-ui";

/*
 * Hand a counted drawer (or a closed day's cash)
 * to the cashier who takes it to the bank
 * (POS §2.7). Empty amount = the counted amount.
 */
export function HandoverSheet({
  source,
  counted,
  onClose,
}: {
  source: { cashSessionId?: string; businessDayId?: string };
  counted: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const create = useCreateHandover();
  const idempotency = useIdempotencyKey();
  const [values, setValues] = useState<HandoverValues>({ receivedBy: "", amount: "", reason: "" });
  const [tried, setTried] = useState(false);
  const problems = handoverProblems(values, counted);
  const differs = values.amount.trim() !== "" && (counted === null || Number(counted) !== Number(values.amount.replace(",", ".")));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("handovers.add")}
      description={counted !== null ? t("handovers.countedHint", { amount: format(counted) }) : t("handovers.addHint")}
      submitLabel={t("handovers.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.receivedBy || values.amount || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync({ body: handoverBody(source, values, counted), key: idempotency.key });
          toast.success(t("handovers.created"));
          onClose();
        } catch (error) {
          showError(error);
          if (!shouldKeepIdempotencyKey(error)) idempotency.renew();
        }
      }}
    >
      <FormField id="handover-receiver" label={t("handovers.receiver")} description={t("handovers.receiverHint")} required error={tried && problems.receivedBy ? t(problems.receivedBy) : undefined}>
        <StaffPicker id="handover-receiver" value={values.receivedBy} onChange={(receivedBy) => setValues({ ...values, receivedBy })} invalid={tried && Boolean(problems.receivedBy)} />
      </FormField>
      <FormField id="handover-amount" label={t("handovers.amount")} description={t("handovers.amountHint")} error={tried && problems.amount ? t(problems.amount) : undefined}>
        <Input id="handover-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} />
      </FormField>
      {differs && (
        <FormField id="handover-reason" label={t("handovers.reason")} required error={tried && problems.reason ? t(problems.reason) : undefined}>
          <Textarea id="handover-reason" rows={3} maxLength={500} value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} />
        </FormField>
      )}
    </FormSheet>
  );
}
