import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  usePostableAccounts,
} from "../accounting/accounting.queries";

import {
  AccountPicker,
} from "../accounting/components/accounting-ui";

import {
  useSaveItem,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  ITEM_TYPES,
  isPostable,
  itemBody,
  itemProblems,
  type ItemValues,
} from "./banking.logic";

import type {
  ItemType,
} from "./banking-types";

/*
 * ==========================================
 * CLASSIFY AN UNMATCHED LINE (W1 §6)
 * ==========================================
 *
 * A fee (money out) or interest (money in) can
 * later post an entry, against its own account
 * or the bank account's default one; the other
 * kinds are notes only.
 */
export function ItemSheet({
  lineId,
  itemId,
  amount,
  description,
  initial,
  onClose,
}: {
  lineId: string;
  itemId: string | null;
  amount: string;
  description?: string | null;
  initial?: Partial<ItemValues>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const save = useSaveItem();
  const ledger = usePostableAccounts();
  const [values, setValues] = useState<ItemValues>({ item_type: initial?.item_type ?? "", counter_account_id: initial?.counter_account_id ?? "", notes: initial?.notes ?? "" });
  const [tried, setTried] = useState(false);
  const problems = itemProblems(values, amount);
  const set = (patch: Partial<ItemValues>) => setValues((current) => ({ ...current, ...patch }));
  const counterType = values.item_type === "bank_fee" ? "expense" : "revenue";
  const counters = (ledger.data ?? []).filter((row) => row.type === counterType);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(itemId ? "items.edit" : "items.classify")}
      description={t("items.classifyHint", { amount: format(amount, { signed: true }) })}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.item_type || values.notes)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: itemId ?? undefined, body: itemBody(values, itemId ? null : lineId) });
          toast.success(t("items.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      {description && <p className="type-body-sm text-fg-secondary"><bdi>{description}</bdi></p>}
      <FormField id="item-type" label={t("items.type")} required error={tried && problems.item_type ? t(problems.item_type) : undefined}>
        <Select
          aria-label={t("items.type")}
          dir={i18n.dir()}
          value={values.item_type}
          isInvalid={Boolean(tried && problems.item_type)}
          placeholder={t("items.chooseType")}
          onValueChange={(value) => set({ item_type: value as ItemType, counter_account_id: "" })}
          options={ITEM_TYPES.map((value) => ({ value, label: t(`items.types.${value}`) }))}
        />
      </FormField>
      {values.item_type && <p className="type-caption text-fg-secondary">{t(`items.typeHints.${values.item_type}`)}</p>}
      {isPostable(values.item_type || null) && (
        <FormField id="item-counter" label={t("items.counter")} description={t("items.counterHint")}>
          <AccountPicker id="item-counter" accounts={counters} value={values.counter_account_id} onChange={(id) => set({ counter_account_id: id })} allowEmptyLabel={t("items.useDefault")} />
        </FormField>
      )}
      {isPostable(values.item_type || null) && <InfoBanner tone="neutral" title={t("items.noTaxTitle")} description={t("items.noTaxHint")} />}
      <FormField id="item-notes" label={t("common.notes")} error={tried && problems.notes ? t(problems.notes) : undefined}>
        <Textarea id="item-notes" rows={3} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}
