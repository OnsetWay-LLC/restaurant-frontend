import {
  useState,
} from "react";

import {
  FileWarning,
  Pencil,
  Plus,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  IconButton,
  Input,
  PageHeader,
  SearchBar,
  Select,
  Skeleton,
  StatusBadge,
  Switch,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  EIN,
  REJECTION_CATEGORIES,
  createReasonBody,
  patchReasonBody,
  reasonProblems,
  reasonValues,
  type RejectionCategory,
  type RejectionReason,
  type ReasonValues,
} from "./einvoicing-logic";

import {
  useCreateReason,
  useRejectionReasons,
  useUnmappedCodes,
  useUpdateReason,
} from "./einvoicing.queries";

/*
 * ==========================================
 * REJECTION REASONS — /tax/einvoicing/rejection-reasons
 * ==========================================
 *
 * W6 §1.2 (FR-EIV-013): what each code the tax
 * authority sends back means, in Arabic and
 * English, and what to do about it. Codes not
 * classified yet are listed so they can be
 * added.
 */
const ALL = "__all__";

function ReasonSheet({ reason, initial, onClose }: { reason: RejectionReason | null; initial?: Partial<RejectionReason>; onClose: () => void }) {
  const { t } = useTranslation("restaurant/tax");
  const create = useCreateReason();
  const update = useUpdateReason();
  const showError = useErrorToast();
  const before = reasonValues(reason ?? initial);
  const [values, setValues] = useState<ReasonValues>(before);
  const [tried, setTried] = useState(false);
  const problems = reasonProblems(values);
  const set = (patch: Partial<ReasonValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (field: keyof ReasonValues) => (tried && problems[field] ? t(problems[field] as string) : undefined);
  const patch = reason ? patchReasonBody(before, values) : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={reason ? t("einvoicing.reasons.editTitle") : t("einvoicing.reasons.addTitle")}
      description={t("einvoicing.reasons.sheetHint")}
      submitLabel={reason ? t("einvoicing.save") : t("einvoicing.reasons.add")}
      submitDisabled={Boolean(patch && Object.keys(patch).length === 0)}
      isSubmitting={create.isPending || update.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(before)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          if (reason) await update.mutateAsync({ id: reason.id, body: patch ?? {} });
          else await create.mutateAsync(createReasonBody(values));

          toast.success(t("einvoicing.reasons.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[8rem_1fr]">
          <FormField id="reason-country" label={t("einvoicing.reasons.country")} required error={error("countryCode")}>
            <Input id="reason-country" dir="ltr" maxLength={2} className="uppercase" value={values.countryCode} onChange={(event) => set({ countryCode: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })} />
          </FormField>
          <FormField id="reason-code" label={t("einvoicing.reasons.code")} description={t("einvoicing.reasons.codeHint")} required error={error("errorCode")}>
            <Input id="reason-code" dir="ltr" className="font-mono" maxLength={120} value={values.errorCode} onChange={(event) => set({ errorCode: event.target.value })} />
          </FormField>
        </div>
        <FormField id="reason-category" label={t("einvoicing.reasons.category")}>
          <Select
            aria-label={t("einvoicing.reasons.category")}
            dir={i18n.dir()}
            value={values.category}
            onValueChange={(value) => set({ category: value as RejectionCategory })}
            options={REJECTION_CATEGORIES.map((value) => ({ value, label: t(`einvoicing.categories.${value}`) }))}
          />
        </FormField>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="reason-msg-ar" label={t("einvoicing.reasons.messageAr")} required error={error("messageAr")}>
            <Textarea id="reason-msg-ar" dir="rtl" rows={3} maxLength={1000} value={values.messageAr} onChange={(event) => set({ messageAr: event.target.value })} />
          </FormField>
          <FormField id="reason-msg-en" label={t("einvoicing.reasons.messageEn")}>
            <Textarea id="reason-msg-en" dir="ltr" rows={3} maxLength={1000} value={values.messageEn} onChange={(event) => set({ messageEn: event.target.value })} />
          </FormField>
          <FormField id="reason-act-ar" label={t("einvoicing.reasons.actionAr")} required error={error("actionAr")}>
            <Textarea id="reason-act-ar" dir="rtl" rows={3} maxLength={1000} value={values.actionAr} onChange={(event) => set({ actionAr: event.target.value })} />
          </FormField>
          <FormField id="reason-act-en" label={t("einvoicing.reasons.actionEn")}>
            <Textarea id="reason-act-en" dir="ltr" rows={3} maxLength={1000} value={values.actionEn} onChange={(event) => set({ actionEn: event.target.value })} />
          </FormField>
        </div>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("einvoicing.reasons.retryable")}
            <span className="block type-caption text-fg-secondary">{t("einvoicing.reasons.retryableHint")}</span>
          </span>
          <Switch checked={values.retryable} onCheckedChange={(checked) => set({ retryable: checked })} />
        </label>
        {reason && (
          <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
            <span>{t("einvoicing.reasons.active")}</span>
            <Switch checked={values.active} onCheckedChange={(checked) => set({ active: checked })} />
          </label>
        )}
      </div>
    </FormSheet>
  );
}

function CatalogTab({ onEdit }: { onEdit: (reason: RejectionReason) => void }) {
  const { t } = useTranslation("restaurant/tax");
  const canManage = useCan(EIN.catalogManage);
  const countryName = useCountryName();
  const [country, setCountry] = useState("");
  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const query = useRejectionReasons({ country_code: country || undefined, category: category || undefined, q: term || undefined });
  const rows = query.data ?? [];
  const language = i18n.resolvedLanguage ?? "en";
  const ar = language.startsWith("ar");

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_8rem_14rem]">
        <SearchBar value={search} onValueChange={setSearch} placeholder={t("einvoicing.reasons.search")} searchLabel={t("einvoicing.reasons.search")} clearLabel={t("einvoicing.reasons.clearSearch")} />
        <Input aria-label={t("einvoicing.reasons.country")} placeholder={t("einvoicing.reasons.countryShort")} dir="ltr" maxLength={2} className="uppercase" value={country} onChange={(event) => setCountry(event.target.value.toUpperCase().replace(/[^A-Z]/g, ""))} />
        <Select
          aria-label={t("einvoicing.reasons.category")}
          dir={i18n.dir()}
          value={category || ALL}
          onValueChange={(value) => setCategory(value === ALL ? "" : value)}
          options={[{ value: ALL, label: t("einvoicing.reasons.allCategories") }, ...REJECTION_CATEGORIES.map((value) => ({ value, label: t(`einvoicing.categories.${value}`) }))]}
        />
      </div>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<FileWarning aria-hidden="true" className="size-6" />} title={t("einvoicing.reasons.empty")} />
      ) : (
        <ul className={`divide-y divide-table-divider rounded-card border border-border bg-surface transition-opacity ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          {rows.map((reason) => {
            const message = ar ? reason.message_ar || reason.message_en : reason.message_en || reason.message_ar;
            const action = ar ? reason.suggested_action_ar || reason.suggested_action_en : reason.suggested_action_en || reason.suggested_action_ar;

            return (
              <li key={reason.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{message}</span>
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 type-caption text-fg-secondary">{t(`einvoicing.categories.${reason.category}`, { defaultValue: reason.category })}</span>
                    {reason.is_retryable && <StatusBadge status="info">{t("einvoicing.reasons.retryBadge")}</StatusBadge>}
                    {!reason.is_active && <StatusBadge status="inactive">{t("einvoicing.reasons.inactive")}</StatusBadge>}
                  </div>
                  {action && <p className="type-body-sm text-fg-secondary">{t("einvoicing.reasons.whatToDo")}: {action}</p>}
                  <p className="type-caption text-fg-muted">
                    {countryName(reason.country_code)} · <bdi dir="ltr" className="font-mono">{reason.error_code}</bdi>
                  </p>
                </div>
                {canManage && <IconButton variant="ghost" aria-label={t("einvoicing.reasons.editNamed", { code: reason.error_code })} icon={<Pencil />} onClick={() => onEdit(reason)} />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function UnmappedTab({ onClassify }: { onClassify: (initial: Partial<RejectionReason>) => void }) {
  const { t } = useTranslation("restaurant/tax");
  const query = useUnmappedCodes(true);
  const countryName = useCountryName();
  const rows = query.data ?? [];
  const locale = i18n.resolvedLanguage ?? "en";

  if (query.isPending) return <Skeleton className="h-40 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (rows.length === 0) return <EmptyState icon={<FileWarning aria-hidden="true" className="size-6" />} title={t("einvoicing.reasons.noUnmapped")} description={t("einvoicing.reasons.noUnmappedHint")} />;

  return (
    <ul className="divide-y divide-table-divider rounded-card border border-border bg-surface">
      {rows.map((row) => (
        <li key={`${row.country_code}-${row.error_code}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="min-w-0 space-y-1">
            <p className="flex flex-wrap items-center gap-2">
              <bdi dir="ltr" className="font-mono font-semibold text-fg">{row.error_code}</bdi>
              <StatusBadge status="warning">{t("einvoicing.reasons.unclassified")}</StatusBadge>
            </p>
            <p className="type-caption text-fg-muted">
              {countryName(row.country_code)} · {t("einvoicing.reasons.documents", { count: row.documents })}
              {row.last_seen_at && <> · {t("einvoicing.reasons.lastSeen", { time: formatDateTime(row.last_seen_at, locale) })}</>}
            </p>
          </div>
          <Button size="sm" variant="outline" onClick={() => onClassify({ country_code: row.country_code, error_code: row.error_code })}>{t("einvoicing.reasons.classify")}</Button>
        </li>
      ))}
    </ul>
  );
}

export function RejectionReasonsPage() {
  const { t } = useTranslation("restaurant/tax");
  const canManage = useCan(EIN.catalogManage);
  const [params, setParams] = useSearchParams();
  const [sheet, setSheet] = useState<{ reason: RejectionReason | null; initial?: Partial<RejectionReason> } | null>(null);
  const tabs = canManage ? (["catalog", "unmapped"] as const) : (["catalog"] as const);
  const tab = (tabs as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as string) : "catalog";

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("einvoicing.reasons.title")}
        description={t("einvoicing.reasons.description")}
        actions={
          canManage ? (
            <Button onClick={() => setSheet({ reason: null })}>
              <Plus aria-hidden="true" className="size-4" />
              {t("einvoicing.reasons.add")}
            </Button>
          ) : undefined
        }
      />
      <Tabs
        value={tab}
        dir={i18n.dir()}
        onValueChange={(value) => {
          setParams((current) => {
            const next = new URLSearchParams(current);

            next.set("tab", value);

            return next;
          }, { replace: true });
        }}
      >
        <TabsList aria-label={t("einvoicing.reasons.title")}>
          {tabs.map((value) => (
            <TabsTrigger key={value} value={value}>{t(`einvoicing.reasons.tabs.${value}`)}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="catalog"><CatalogTab onEdit={(reason) => setSheet({ reason })} /></TabsContent>
        {canManage && <TabsContent value="unmapped"><UnmappedTab onClassify={(initial) => setSheet({ reason: null, initial })} /></TabsContent>}
      </Tabs>
      {sheet && <ReasonSheet reason={sheet.reason} initial={sheet.initial} onClose={() => setSheet(null)} />}
    </section>
  );
}
