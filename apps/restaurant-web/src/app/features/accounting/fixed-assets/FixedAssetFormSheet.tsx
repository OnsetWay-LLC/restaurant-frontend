import {
  useMemo,
  useState,
} from "react";

import {
  Lock,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  usePostableAccounts,
} from "../accounting.queries";

import {
  AccountPicker,
  Amount,
} from "../components/accounting-ui";

import {
  useCostCenterNames,
} from "../cost-centers/cost-centers.api";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  BranchSelect,
} from "../n7-ui";

import {
  useMonthLabel,
} from "../n7-hooks";

import {
  useAssetCategories,
  useSaveAsset,
} from "./fixed-assets.api";

import {
  METHODS,
  assetBody,
  assetProblems,
  assetValues,
  isAssetLocked,
  previewSchedule,
  withCategoryDefaults,
  type AssetValues,
} from "./fixed-assets.logic";

import type {
  FixedAsset,
} from "./fixed-assets.types";

const PREVIEW_ROWS = 12;

/*
 * ==========================================
 * NEW / EDIT FIXED ASSET (N7 §2)
 * ==========================================
 *
 * New: branch, category (its defaults fill
 * method and life), cost and life, with an
 * estimate of the schedule; the server sends
 * the real one back. Optionally post the
 * purchase entry (offset account). Edit:
 * description fields always; cost, method,
 * life and dates lock after the first
 * depreciation or purchase entry (then
 * "adjust cost" is the way).
 */
export function FixedAssetFormSheet({
  asset,
  bookId,
  defaultBranch,
  onClose,
  onSaved,
}: {
  asset?: FixedAsset | null;
  bookId: string | null;
  defaultBranch?: string;
  onClose: () => void;
  onSaved?: (asset: FixedAsset) => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useN7ErrorToast();
  const save = useSaveAsset();
  const idempotency = useIdempotencyKey();
  const monthLabel = useMonthLabel();
  const categories = useAssetCategories(bookId);
  const accounts = usePostableAccounts(true, bookId);
  const centers = useCostCenterNames();
  const isNew = !asset;
  const locked = asset ? isAssetLocked(asset) : false;
  const [values, setValues] = useState<AssetValues>(() => assetValues(asset, defaultBranch ?? ""));
  const [tried, setTried] = useState(false);
  const problems = assetProblems(values, isNew);
  const set = (patch: Partial<AssetValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const preview = useMemo(() => previewSchedule(values), [values]);
  const initial = useMemo(() => JSON.stringify(assetValues(asset, defaultBranch ?? "")), [asset, defaultBranch]);
  const categoryLabel = (row: { name_ar: string; name_en?: string | null }) => (language.startsWith("ar") ? row.name_ar : row.name_en || row.name_ar);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={isNew ? t("fixedAssets.form.newTitle") : t("fixedAssets.form.editTitle")}
      description={isNew ? t("fixedAssets.form.newHint") : t("fixedAssets.form.editHint")}
      submitLabel={isNew ? t("fixedAssets.form.create") : t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== initial}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        const body = assetBody(values, asset, locked);

        if (!isNew && !Object.keys(body).length) {
          onClose();

          return;
        }

        try {
          const saved = await save.mutateAsync({ id: asset?.id, body, key: isNew ? idempotency.key : undefined });

          toast.success(isNew ? t("fixedAssets.form.created") : t("fixedAssets.form.saved"));
          onSaved?.(saved);
          onClose();
        } catch (failure) {
          showError(failure);
          if (isNew && !shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      {locked && <InfoBanner tone="info" icon={<Lock aria-hidden="true" className="size-4" />} title={t("fixedAssets.form.lockedTitle")} description={t("fixedAssets.form.lockedHint")} />}

      {isNew && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="fa-branch" label={t("n7.branch")} required error={error("branch_id")}>
            <BranchSelect value={values.branch_id} onChange={(id) => set({ branch_id: id })} invalid={Boolean(error("branch_id"))} />
          </FormField>
          <FormField id="fa-category" label={t("fixedAssets.category")} required error={error("category_id")}>
            <Select
              aria-label={t("fixedAssets.category")}
              dir={i18n.dir()}
              value={values.category_id}
              isInvalid={Boolean(error("category_id"))}
              placeholder={t("fixedAssets.chooseCategory")}
              onValueChange={(id) => setValues((current) => withCategoryDefaults({ ...current, category_id: id }, (categories.data ?? []).find((row) => row.id === id)))}
              options={(categories.data ?? []).map((row) => ({ value: row.id, label: categoryLabel(row) }))}
            />
          </FormField>
        </div>
      )}

      <FormField id="fa-name" label={t("fixedAssets.name")} required error={error("name")}>
        <Input id="fa-name" maxLength={200} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="fa-acq" label={t("fixedAssets.acquisitionDate")} required error={error("acquisition_date")}>
          <Input id="fa-acq" type="date" dir="ltr" disabled={locked} value={values.acquisition_date} onChange={(event) => set({ acquisition_date: event.target.value })} />
        </FormField>
        <FormField id="fa-service" label={t("fixedAssets.inServiceDate")} description={t("fixedAssets.inServiceHint")} error={error("in_service_date")}>
          <Input id="fa-service" type="date" dir="ltr" disabled={locked} value={values.in_service_date} onChange={(event) => set({ in_service_date: event.target.value })} />
        </FormField>
        <FormField id="fa-cost" label={t("fixedAssets.cost")} required error={error("acquisition_cost")}>
          <Input id="fa-cost" inputMode="decimal" dir="ltr" disabled={locked} value={values.acquisition_cost} onChange={(event) => set({ acquisition_cost: event.target.value })} />
        </FormField>
        <FormField id="fa-salvage" label={t("fixedAssets.salvage")} error={error("salvage_value")}>
          <Input id="fa-salvage" inputMode="decimal" dir="ltr" disabled={locked} value={values.salvage_value} onChange={(event) => set({ salvage_value: event.target.value })} />
        </FormField>
        <FormField id="fa-life" label={t("fixedAssets.lifeMonths")} description={t("fixedAssets.lifeHint")} error={error("useful_life_months")}>
          <Input id="fa-life" inputMode="numeric" dir="ltr" disabled={locked} value={values.useful_life_months} onChange={(event) => set({ useful_life_months: event.target.value.replace(/\D/g, "").slice(0, 4) })} />
        </FormField>
        <FormField id="fa-method" label={t("fixedAssets.method")}>
          <Select
            aria-label={t("fixedAssets.method")}
            dir={i18n.dir()}
            disabled={locked}
            value={values.depreciation_method || "default"}
            onValueChange={(next) => set({ depreciation_method: next === "default" ? "" : (next as AssetValues["depreciation_method"]) })}
            options={[{ value: "default", label: t("fixedAssets.methodDefault") }, ...METHODS.map((value) => ({ value, label: t(`fixedAssets.methods.${value}`) }))]}
          />
        </FormField>
        {values.depreciation_method === "declining_balance" && (
          <FormField id="fa-factor" label={t("fixedAssets.factor")} description={t("fixedAssets.factorHint")} error={error("declining_factor")}>
            <Input id="fa-factor" inputMode="decimal" dir="ltr" disabled={locked} placeholder="2" value={values.declining_factor} onChange={(event) => set({ declining_factor: event.target.value })} />
          </FormField>
        )}
        <FormField id="fa-center" label={t("costCenters.center")}>
          <Select aria-label={t("costCenters.center")} dir={i18n.dir()} value={values.cost_center_id || "none"} onValueChange={(next) => set({ cost_center_id: next === "none" ? "" : next })} options={[{ value: "none", label: t("costCenters.none") }, ...centers.options().map((option) => option)]} />
        </FormField>
        <FormField id="fa-serial" label={t("fixedAssets.serialNo")}>
          <Input id="fa-serial" dir="ltr" maxLength={100} value={values.serial_no} onChange={(event) => set({ serial_no: event.target.value })} />
        </FormField>
        <FormField id="fa-ref" label={t("fixedAssets.reference")}>
          <Input id="fa-ref" maxLength={100} value={values.reference} onChange={(event) => set({ reference: event.target.value })} />
        </FormField>
      </div>

      <FormField id="fa-desc" label={t("fixedAssets.descriptionField")}>
        <Textarea id="fa-desc" rows={2} maxLength={1000} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>

      {isNew && (
        <div className="space-y-3 rounded-input border border-border p-3">
          <label className="flex items-center justify-between gap-3 type-body-sm font-medium text-fg">
            <span>{t("fixedAssets.form.postAcquisition")}</span>
            <Switch checked={values.post_acquisition} onCheckedChange={(checked) => set({ post_acquisition: checked })} aria-label={t("fixedAssets.form.postAcquisition")} />
          </label>
          <p className="type-caption text-fg-secondary">{t("fixedAssets.form.postAcquisitionHint")}</p>
          {values.post_acquisition && (
            <FormField id="fa-offset" label={t("fixedAssets.form.offsetAccount")} required error={error("offset_account_id")}>
              <AccountPicker id="fa-offset" accounts={accounts.data ?? []} value={values.offset_account_id} onChange={(id) => set({ offset_account_id: id })} isInvalid={Boolean(error("offset_account_id"))} />
            </FormField>
          )}
        </div>
      )}

      {!locked && preview.length > 0 && (
        <section className="space-y-2" aria-label={t("fixedAssets.form.previewTitle")}>
          <h3 className="type-body-sm font-semibold text-fg">{t("fixedAssets.form.previewTitle")}</h3>
          <p className="type-caption text-fg-secondary">{t("fixedAssets.form.previewHint", { count: preview.length })}</p>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("fixedAssets.month")}</TableHead>
                  <TableHead>{t("fixedAssets.depreciation")}</TableHead>
                  <TableHead>{t("fixedAssets.bookValue")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.slice(0, PREVIEW_ROWS).map((row) => (
                  <TableRow key={row.month}>
                    <TableCell>{monthLabel(row.month)}</TableCell>
                    <TableCell><Amount value={row.amount} /></TableCell>
                    <TableCell><Amount value={row.bookValue} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {preview.length > PREVIEW_ROWS && <p className="type-caption text-fg-muted">{t("fixedAssets.form.previewMore", { count: preview.length - PREVIEW_ROWS })}</p>}
        </section>
      )}
    </FormSheet>
  );
}
