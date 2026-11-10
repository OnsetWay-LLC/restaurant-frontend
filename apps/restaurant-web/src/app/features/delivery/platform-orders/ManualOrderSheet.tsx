import {
  useState,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useProviders,
} from "../providers/providers.queries";

import {
  useCreatePlatformOrder,
} from "./po.api";

import {
  COLLECTION_MODES,
  manualProblems,
  type CollectionMode,
  type ManualValues,
} from "./po-logic";

/*
 * ==========================================
 * MANUAL PLATFORM ORDER (D1 §5)
 * ==========================================
 *
 * For a platform without a live connection:
 * the order number on the tablet, the lines
 * by the platform's item code, and how it is
 * paid. Prices are optional (the price list
 * fills them).
 */
function nowLocal(): string {
  const now = new Date();

  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());

  return now.toISOString().slice(0, 16);
}

export function ManualOrderSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const providers = useProviders({ status: "active", page: 1, limit: 100 });
  const create = useCreatePlatformOrder();
  const errorToast = useErrorToast();
  const [tried, setTried] = useState(false);
  const [values, setValues] = useState<ManualValues>({
    providerId: "",
    branchId: "",
    orderRef: "",
    collectionMode: "provider_collects",
    placedAt: nowLocal(),
    promoCode: "",
    lines: [{ code: "", quantity: "1", unitPrice: "" }],
  });

  const provider = (providers.data?.items ?? []).find((entry) => entry.id === values.providerId);
  const branches = (provider?.branches ?? []).filter((branch) => branch.isActive);
  const problems = manualProblems(values);
  const shown = (key: Parameters<typeof problems.includes>[0]) => (tried && problems.includes(key) ? t(`platformOrders.manual.errors.${key}`) : undefined);
  const setLine = (index: number, patch: Partial<ManualValues["lines"][number]>) =>
    setValues({ ...values, lines: values.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)) });

  return (
    <FormSheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={t("platformOrders.manual.title")}
      description={t("platformOrders.manual.hint")}
      submitLabel={t("platformOrders.manual.submit")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.orderRef || values.providerId)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (problems.length) return;

        try {
          await create.mutateAsync(values);
          toast.success(t("platformOrders.manual.done", { ref: values.orderRef.trim() }));
          onClose();
        } catch (error) {
          errorToast(error);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="po-manual-provider" label={t("platformOrders.fields.provider")} required error={shown("provider")}>
          <Select
            aria-label={t("platformOrders.fields.provider")}
            dir={i18n.dir()}
            value={values.providerId}
            onValueChange={(providerId) => {
              const next = (providers.data?.items ?? []).find((entry) => entry.id === providerId);
              const only = next?.branches.filter((branch) => branch.isActive) ?? [];

              setValues({ ...values, providerId, branchId: only.length === 1 ? only[0]!.branchId : "" });
            }}
            placeholder={t("platformOrders.manual.pickProvider")}
            options={(providers.data?.items ?? []).map((entry) => ({ value: entry.id, label: entry.name }))}
          />
        </FormField>
        <FormField id="po-manual-branch" label={t("platformOrders.fields.branch")} required error={shown("branch")} description={provider && !branches.length ? t("platformOrders.manual.noBranches") : undefined}>
          <Select
            aria-label={t("platformOrders.fields.branch")}
            dir={i18n.dir()}
            value={values.branchId}
            disabled={!branches.length}
            onValueChange={(branchId) => setValues({ ...values, branchId })}
            placeholder={t("platformOrders.manual.pickBranch")}
            options={branches.map((branch) => ({ value: branch.branchId, label: branch.branchName ?? "—" }))}
          />
        </FormField>
        <FormField id="po-manual-ref" label={t("platformOrders.fields.orderRef")} required error={shown("orderRef")}>
          <Input id="po-manual-ref" dir="ltr" maxLength={100} autoComplete="off" value={values.orderRef} onChange={(event) => setValues({ ...values, orderRef: event.target.value })} />
        </FormField>
        <FormField id="po-manual-placed" label={t("platformOrders.fields.placedAt")} required error={shown("placedAt")}>
          <Input id="po-manual-placed" type="datetime-local" dir="ltr" value={values.placedAt} onChange={(event) => setValues({ ...values, placedAt: event.target.value })} />
        </FormField>
      </div>
      <FormField id="po-manual-collection" label={t("platformOrders.fields.collection")} required>
        <SegmentedControl
          aria-label={t("platformOrders.fields.collection")}
          dir={i18n.dir()}
          value={values.collectionMode}
          onValueChange={(value) => setValues({ ...values, collectionMode: value as CollectionMode })}
          options={COLLECTION_MODES.map((value) => ({ value, label: t(`platformOrders.collection.${value}`) }))}
        />
      </FormField>
      <FormField id="po-manual-promo" label={t("platformOrders.fields.promoCode")}>
        <Input id="po-manual-promo" dir="ltr" maxLength={60} value={values.promoCode} onChange={(event) => setValues({ ...values, promoCode: event.target.value })} />
      </FormField>

      <fieldset className="space-y-2">
        <legend className="type-body-sm font-semibold text-fg">{t("platformOrders.lines")}</legend>
        <p className="type-caption text-fg-muted">{t("platformOrders.manual.linesHint")}</p>
        {values.lines.map((line, index) => (
          <div key={index} className="grid grid-cols-[1fr_5rem_6rem_auto] items-end gap-2">
            <FormField id={`po-line-code-${index}`} label={t("platformOrders.manual.code")} className="gap-1">
              <Input id={`po-line-code-${index}`} dir="ltr" maxLength={80} value={line.code} onChange={(event) => setLine(index, { code: event.target.value })} />
            </FormField>
            <FormField id={`po-line-qty-${index}`} label={t("platformOrders.manual.qty")} className="gap-1">
              <Input id={`po-line-qty-${index}`} dir="ltr" inputMode="decimal" value={line.quantity} onChange={(event) => setLine(index, { quantity: event.target.value })} />
            </FormField>
            <FormField id={`po-line-price-${index}`} label={t("platformOrders.manual.price")} className="gap-1">
              <Input id={`po-line-price-${index}`} dir="ltr" inputMode="decimal" value={line.unitPrice} onChange={(event) => setLine(index, { unitPrice: event.target.value })} />
            </FormField>
            <IconButton
              aria-label={t("platformOrders.manual.removeLine")}
              variant="ghost"
              disabled={values.lines.length === 1}
              onClick={() => setValues({ ...values, lines: values.lines.filter((_, at) => at !== index) })}
              icon={<Trash2 className="size-4" />}
            />
          </div>
        ))}
        {tried && (shown("lines") ?? shown("lineCode") ?? shown("lineQty") ?? shown("linePrice")) && (
          <p role="alert" className="type-caption text-danger">{shown("lines") ?? shown("lineCode") ?? shown("lineQty") ?? shown("linePrice")}</p>
        )}
        <Button type="button" variant="outline" size="sm" disabled={values.lines.length >= 100} onClick={() => setValues({ ...values, lines: [...values.lines, { code: "", quantity: "1", unitPrice: "" }] })}>
          <Plus className="size-4" />
          {t("platformOrders.manual.addLine")}
        </Button>
      </fieldset>
    </FormSheet>
  );
}
