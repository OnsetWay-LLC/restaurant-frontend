import {
  useMemo,
  useState,
} from "react";

import {
  Lock,
  Pencil,
  Plus,
  Settings2,
  Shapes,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SectionCard,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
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
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  accountLabel,
} from "../accounting-logic";

import {
  usePostableAccounts,
} from "../accounting.queries";

import type {
  Account,
} from "../accounting.types";

import {
  BookPicker,
} from "../components/book-picker";

import {
  AccountPicker,
} from "../components/accounting-ui";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  N7,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  useAssetCategories,
  useAssetSettings,
  useSaveAssetSettings,
  useSaveCategory,
} from "./fixed-assets.api";

import {
  METHODS,
  categoryBody,
  categoryProblems,
  categoryValues,
  settingsProblem,
  type CategoryValues,
} from "./fixed-assets.logic";

import type {
  AssetCategory,
  AssetSettings,
  DetailPolicy,
} from "./fixed-assets.types";

function CategorySheet({
  category,
  bookId,
  accounts,
  onClose,
}: {
  category: AssetCategory | null;
  bookId: string | null;
  accounts: readonly Account[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const save = useSaveCategory();
  const idempotency = useIdempotencyKey();
  const isNew = !category;
  const accountsLocked = Boolean(category?.accounts_locked);
  const [values, setValues] = useState<CategoryValues>(() => categoryValues(category));
  const [tried, setTried] = useState(false);
  const problems = categoryProblems(values, isNew);
  const set = (patch: Partial<CategoryValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const initial = useMemo(() => JSON.stringify(categoryValues(category)), [category]);
  const picker = (id: string, field: "asset_account_id" | "accumulated_account_id" | "expense_account_id" | "gain_loss_account_id", label: string, required: boolean) => (
    <FormField id={id} label={label} required={required} error={field === "gain_loss_account_id" ? undefined : error(field)}>
      <AccountPicker id={id} accounts={accounts} value={values[field]} disabled={accountsLocked} allowEmptyLabel={required ? undefined : t("fixedAssets.categories.noAccount")} onChange={(next) => set({ [field]: next })} isInvalid={field === "gain_loss_account_id" ? false : Boolean(error(field))} />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={isNew ? t("fixedAssets.categories.add") : t("fixedAssets.categories.edit")}
      description={t("fixedAssets.categories.formHint")}
      submitLabel={isNew ? t("fixedAssets.categories.create") : t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== initial}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: category?.id, body: categoryBody(values, bookId, category), key: isNew ? idempotency.key : undefined });
          toast.success(t("fixedAssets.categories.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (isNew && !shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      {accountsLocked && <InfoBanner tone="info" icon={<Lock aria-hidden="true" className="size-4" />} title={t("fixedAssets.categories.lockedTitle")} description={t("fixedAssets.categories.lockedHint")} />}
      {isNew && (
        <FormField id="cat-code" label={t("fixedAssets.categories.code")} description={t("fixedAssets.categories.codeHint")} required error={error("code")}>
          <Input id="cat-code" dir="ltr" maxLength={30} value={values.code} onChange={(event) => set({ code: event.target.value })} />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="cat-ar" label={t("n7.nameAr")} required error={error("name_ar")}>
          <Input id="cat-ar" dir="rtl" maxLength={150} value={values.name_ar} onChange={(event) => set({ name_ar: event.target.value })} />
        </FormField>
        <FormField id="cat-en" label={t("n7.nameEn")} error={error("name_en")}>
          <Input id="cat-en" dir="ltr" maxLength={150} value={values.name_en} onChange={(event) => set({ name_en: event.target.value })} />
        </FormField>
        <FormField id="cat-method" label={t("fixedAssets.categories.defaultMethod")}>
          <Select aria-label={t("fixedAssets.categories.defaultMethod")} dir={i18n.dir()} value={values.default_method || "none"} onValueChange={(next) => set({ default_method: next === "none" ? "" : (next as CategoryValues["default_method"]) })} options={[{ value: "none", label: t("fixedAssets.methodDefault") }, ...METHODS.map((value) => ({ value, label: t(`fixedAssets.methods.${value}`) }))]} />
        </FormField>
        <FormField id="cat-life" label={t("fixedAssets.categories.defaultLife")} error={error("default_life_months")}>
          <Input id="cat-life" inputMode="numeric" dir="ltr" value={values.default_life_months} onChange={(event) => set({ default_life_months: event.target.value.replace(/\D/g, "").slice(0, 4) })} />
        </FormField>
      </div>
      {picker("cat-asset", "asset_account_id", t("fixedAssets.categories.assetAccount"), true)}
      {picker("cat-accum", "accumulated_account_id", t("fixedAssets.categories.accumulatedAccount"), true)}
      {picker("cat-expense", "expense_account_id", t("fixedAssets.categories.expenseAccount"), true)}
      {picker("cat-gain", "gain_loss_account_id", t("fixedAssets.categories.gainLossAccount"), false)}
    </FormSheet>
  );
}

function SettingsCard() {
  const query = useAssetSettings();

  return query.data ? <SettingsForm key={JSON.stringify(query.data)} saved={query.data} /> : null;
}

function SettingsForm({
  saved,
}: {
  saved: AssetSettings;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const canChange = useCan(N7.assetDepreciate);
  const showError = useN7ErrorToast();
  const save = useSaveAssetSettings();
  const [values, setValues] = useState<AssetSettings>(saved);
  const dirty = JSON.stringify(values) !== JSON.stringify(saved);
  const problem = settingsProblem(values);

  return (
    <SectionCard title={t("fixedAssets.settings.title")} icon={<Settings2 aria-hidden="true" className="size-4" />}>
      <div className="grid gap-4 sm:grid-cols-3 sm:items-end">
        <label className="flex items-center justify-between gap-3 type-body-sm font-medium text-fg sm:col-span-3">
          <span>
            {t("fixedAssets.settings.job")}
            <span className="block type-caption font-normal text-fg-secondary">{t("fixedAssets.settings.jobHint")}</span>
          </span>
          <Switch disabled={!canChange} checked={values.depreciation_job_enabled} onCheckedChange={(checked) => setValues({ ...values, depreciation_job_enabled: checked })} aria-label={t("fixedAssets.settings.job")} />
        </label>
        <FormField id="fa-job-day" label={t("fixedAssets.settings.jobDay")} error={problem ? t(problem) : undefined}>
          <Input id="fa-job-day" inputMode="numeric" dir="ltr" disabled={!canChange} value={String(values.job_day)} onChange={(event) => setValues({ ...values, job_day: Number(event.target.value.replace(/\D/g, "").slice(0, 2)) })} />
        </FormField>
        <FormField id="fa-policy" label={t("fixedAssets.settings.policy")}>
          <Select aria-label={t("fixedAssets.settings.policy")} dir={i18n.dir()} disabled={!canChange} value={values.detail_policy} onValueChange={(next) => setValues({ ...values, detail_policy: next as DetailPolicy })} options={(["per_branch", "per_asset"] as const).map((value) => ({ value, label: t(`fixedAssets.settings.policies.${value}`) }))} />
        </FormField>
        {canChange && (
          <Button
            disabled={!dirty || Boolean(problem) || save.isPending}
            onClick={async () => {
              try {
                await save.mutateAsync({ depreciation_job_enabled: values.depreciation_job_enabled, detail_policy: values.detail_policy, job_day: values.job_day });
                toast.success(t("fixedAssets.settings.saved"));
              } catch (failure) {
                showError(failure);
              }
            }}
          >
            {t("common.save")}
          </Button>
        )}
      </div>
    </SectionCard>
  );
}

/*
 * ==========================================
 * ASSET CATEGORIES — /accounting/fixed-assets/categories
 * ==========================================
 *
 * N7 §2: per book, a category's four
 * accounts (asset, accumulated, expense,
 * gain/loss) and its defaults. The accounts
 * lock after the first posted depreciation.
 * Below: the monthly job and how detailed its
 * entries are.
 */
export function AssetCategoriesPage() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const canConfigure = useCan(N7.assetConfigure);
  const { book, openBooks, setBook, bookId } = useBookParam();
  const query = useAssetCategories(bookId, Boolean(bookId));
  const accounts = usePostableAccounts(Boolean(bookId), bookId);
  const [editing, setEditing] = useState<AssetCategory | "new" | null>(null);
  const rows = query.data ?? [];
  const accountName = (id: string | null | undefined) => {
    const account = (accounts.data ?? []).find((row) => row.id === id);

    return account ? accountLabel(account) : "—";
  };

  return (
    <>
      <ListPageTemplate
        title={t("fixedAssets.categories.title")}
        description={t("fixedAssets.categories.description")}
        total={rows.length}
        primaryAction={canConfigure ? <Button onClick={() => setEditing("new")}><Plus aria-hidden="true" className="size-4" />{t("fixedAssets.categories.add")}</Button> : undefined}
        summary={<SettingsCard />}
        filters={<BookPicker id="cat-book" books={openBooks} value={book} onChange={setBook} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <Shapes aria-hidden="true" className="size-6" />, title: t("fixedAssets.categories.empty"), description: t("fixedAssets.categories.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fixedAssets.category")}</TableHead>
                <TableHead>{t("fixedAssets.categories.defaults")}</TableHead>
                <TableHead>{t("fixedAssets.categories.accounts")}</TableHead>
                {canConfigure && <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <span className="font-semibold text-fg"><bdi>{language.startsWith("ar") ? row.name_ar : row.name_en || row.name_ar}</bdi></span>
                    <p className="type-caption text-fg-secondary"><bdi dir="ltr">{row.code}</bdi></p>
                  </TableCell>
                  <TableCell className="type-body-sm">
                    {row.default_method ? t(`fixedAssets.methods.${row.default_method}`) : "—"}
                    {row.default_life_months ? <p className="type-caption text-fg-secondary">{t("fixedAssets.months", { count: row.default_life_months })}</p> : null}
                  </TableCell>
                  <TableCell className="type-caption text-fg-secondary">
                    <p><bdi>{accountName(row.asset_account_id)}</bdi></p>
                    <p><bdi>{accountName(row.accumulated_account_id)}</bdi></p>
                    <p><bdi>{accountName(row.expense_account_id)}</bdi></p>
                  </TableCell>
                  {canConfigure && <TableCell><IconButton variant="ghost" aria-label={t("fixedAssets.categories.edit")} icon={<Pencil />} onClick={() => setEditing(row)} /></TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <CategorySheet category={editing === "new" ? null : editing} bookId={bookId} accounts={accounts.data ?? []} onClose={() => setEditing(null)} />}
    </>
  );
}
