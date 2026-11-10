import {
  useState,
} from "react";

import {
  Download,
  Layers,
  Plus,
  ScanLine,
  Ticket,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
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
  useBranchContext,
} from "../../branch/branch-context";

import {
  useMoney,
} from "../../lib/money";

import {
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  CustomerPicker,
} from "../crm/crm-ui";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  PRM,
  exportBatch,
  useBatches,
  useCoupon,
  useCoupons,
  useCreateBatch,
  useCreateCoupon,
  useUpdateCoupon,
  useValidateCoupon,
  type Coupon,
} from "./promotions-common";

import {
  usePrmErrorToast,
} from "./promotions-errors";

import {
  language,
  usePromotionNames,
} from "./promotions-hooks";

import {
  COUPON_KINDS,
  COUPON_STATUSES,
  EMPTY_BATCH,
  EMPTY_COUPON,
  batchBody,
  batchProblems,
  batchSample,
  couponBody,
  couponEditProblems,
  couponProblems,
  isoToLocal,
  localToIso,
  type BatchValues,
  type CouponKind,
  type CouponValues,
} from "./promotions.logic";

import {
  EmptyLine,
  PromotionSelect,
  TableScroll,
} from "./promotions-ui";

const PAGE_SIZE = 50;

const COUPON_TONE: Record<string, "success" | "neutral" | "warning" | "danger" | "info"> = {
  active: "success",
  disabled: "neutral",
  redeemed: "info",
  exhausted: "warning",
  expired: "neutral",
};

const usedOf = (row: Coupon) => row.redeemed_count ?? row.redemptions_count ?? row.used_count ?? 0;

/*
 * ==========================================
 * COUPONS — /promotions/coupons (PRM §4)
 * ==========================================
 *
 * Coupon codes are what the customer types, so
 * they are shown. One-off codes, batches (with
 * CSV export) and a check of any code.
 */
export function CouponsPage() {
  const { t } = useTranslation("restaurant/promotions");
  const [tab, setTab] = useState<"codes" | "batches">("codes");
  const canValidate = useCan(PRM.couponValidate);
  const [checking, setChecking] = useState(false);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("coupons.title")}
        description={t("coupons.description")}
        actions={
          canValidate ? (
            <Button variant="outline" onClick={() => setChecking(true)}>
              <ScanLine aria-hidden="true" className="size-4" />
              {t("coupons.check")}
            </Button>
          ) : undefined
        }
      />
      <SegmentedControl
        aria-label={t("coupons.title")}
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) => setTab(value as "codes" | "batches")}
        options={[
          { value: "codes", label: t("coupons.codes"), icon: <Ticket aria-hidden="true" className="size-4" /> },
          { value: "batches", label: t("coupons.batches"), icon: <Layers aria-hidden="true" className="size-4" /> },
        ]}
      />
      {tab === "codes" ? <CodesList /> : <BatchesList />}
      {checking && <CheckSheet onClose={() => setChecking(false)} />}
    </section>
  );
}

function CodesList() {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const canManage = useHeadOfficeCan(PRM.couponManage);
  const list = useListUrlState(["promotion", "status", "batch"]);
  const batches = useBatches();
  const names = usePromotionNames();
  const query = useCoupons({ q: list.search.trim() || undefined, promotion_code: list.filters.promotion ?? undefined, status: list.filters.status ?? undefined, batch_id: list.filters.batch ?? undefined, page: list.page, limit: PAGE_SIZE });
  const rows = query.data?.items ?? [];
  const pages = pageCount(query.data?.total ?? 0, PAGE_SIZE);
  const [creating, setCreating] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  return (
    <>
      <ListPageTemplate
        title={t("coupons.codes")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("coupons.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("coupons.search") }}
        filters={
          <>
            <PromotionSelect label={t("coupons.promotion")} value={list.filters.promotion ?? ""} onChange={(value) => list.setFilter("promotion", value || null)} allowAll={t("coupons.allPromotions")} />
            <Select
              aria-label={t("list.status")}
              dir={i18n.dir()}
              value={list.filters.status ?? "all"}
              onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
              options={[{ value: "all", label: t("list.allStatuses") }, ...COUPON_STATUSES.map((value) => ({ value, label: t(`coupons.status.${value}`) }))]}
            />
            <Select
              aria-label={t("coupons.batch")}
              dir={i18n.dir()}
              value={list.filters.batch ?? "all"}
              onValueChange={(value) => list.setFilter("batch", value === "all" ? null : value)}
              options={[{ value: "all", label: t("coupons.allBatches") }, ...(batches.data ?? []).map((batch) => ({ value: batch.id, label: batch.name }))]}
            />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || list.filters.promotion || list.filters.status || list.filters.batch)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Ticket aria-hidden="true" className="size-6" />, title: t("coupons.empty"), description: t("coupons.emptyHint") }}
        pagination={{ page: Math.min(list.page, pages), pageCount: pages, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("coupons.code")}</TableHead>
                <TableHead>{t("coupons.promotion")}</TableHead>
                <TableHead>{t("coupons.kind")}</TableHead>
                <TableHead className="text-end">{t("coupons.used")}</TableHead>
                <TableHead>{t("coupons.validTo")}</TableHead>
                <TableHead>{t("list.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <button type="button" onClick={() => setOpenId(row.id)} className="font-mono font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline" dir="ltr">
                      {row.code}
                    </button>
                    {row.batch_name && <span className="block type-caption text-fg-secondary">{row.batch_name}</span>}
                  </TableCell>
                  <TableCell>
                    <bdi>{(lang.startsWith("ar") ? row.promotion_name_ar : row.promotion_name_en) ?? row.promotion_name ?? names.byCode(row.promotion_code)}</bdi>
                  </TableCell>
                  <TableCell>{t(`coupons.kinds.${row.coupon_kind}`, { defaultValue: row.coupon_kind })}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.max_redemptions ? `${usedOf(row)} / ${row.max_redemptions}` : usedOf(row)}</TableCell>
                  <TableCell>{row.valid_to ? formatDate(row.valid_to, lang) : "—"}</TableCell>
                  <TableCell>
                    <Badge variant={COUPON_TONE[row.status] ?? "neutral"}>{t(`coupons.status.${row.status}`, { defaultValue: row.status })}</Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>
      {creating && <CouponSheet onClose={() => setCreating(false)} />}
      {openId && <CouponDetailSheet id={openId} onClose={() => setOpenId(null)} />}
    </>
  );
}

function CouponSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const create = useCreateCoupon();
  const [values, setValues] = useState<CouponValues>(EMPTY_COUPON);
  const [customerName, setCustomerName] = useState("");
  const [tried, setTried] = useState(false);
  const problems = couponProblems(values);
  const shown = (key: string) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof CouponValues>(key: K, value: CouponValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("coupons.newTitle")}
      description={t("coupons.newHint")}
      submitLabel={t("coupons.create")}
      isSubmitting={create.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(EMPTY_COUPON)}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const created = await create.mutateAsync(couponBody(values));

          toast.success(t("coupons.created", { code: created?.code ?? values.code.toUpperCase() }));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="prm-coupon-promo" label={t("coupons.promotion")} required error={shown("promotion_code")}>
        <PromotionSelect label={t("coupons.promotion")} value={values.promotion_code} invalid={Boolean(shown("promotion_code"))} onChange={(value) => set("promotion_code", value)} />
      </FormField>
      <FormField id="prm-coupon-kind" label={t("coupons.kind")}>
        <Select aria-label={t("coupons.kind")} dir={i18n.dir()} value={values.coupon_kind} onValueChange={(value) => set("coupon_kind", value as CouponKind)} options={COUPON_KINDS.map((value) => ({ value, label: t(`coupons.kinds.${value}`) }))} />
      </FormField>
      {values.coupon_kind === "customer_specific" && (
        <FormField id="prm-coupon-customer" label={t("coupons.customer")} required error={shown("customer_id")}>
          <CustomerPicker
            id="prm-coupon-customer"
            value={values.customer_id}
            selectedLabel={customerName}
            invalid={Boolean(shown("customer_id"))}
            onPick={(customer) => {
              set("customer_id", customer?.id ?? "");
              setCustomerName(customer?.name ?? "");
            }}
          />
        </FormField>
      )}
      <FormField id="prm-coupon-code" label={t("coupons.code")} description={t("coupons.codeHint")} error={shown("code")}>
        <Input id="prm-coupon-code" dir="ltr" maxLength={60} value={values.code} onChange={(event) => set("code", event.target.value.toUpperCase())} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="prm-coupon-max" label={t("coupons.maxRedemptions")} error={shown("max_redemptions")}>
          <Input id="prm-coupon-max" inputMode="numeric" dir="ltr" value={values.max_redemptions} onChange={(event) => set("max_redemptions", event.target.value)} />
        </FormField>
        <FormField id="prm-coupon-per" label={t("coupons.maxPerCustomer")} error={shown("max_per_customer")}>
          <Input id="prm-coupon-per" inputMode="numeric" dir="ltr" value={values.max_per_customer} onChange={(event) => set("max_per_customer", event.target.value)} />
        </FormField>
        <FormField id="prm-coupon-from" label={t("schedule.validFrom")}>
          <Input id="prm-coupon-from" type="datetime-local" dir="ltr" value={values.valid_from} onChange={(event) => set("valid_from", event.target.value)} />
        </FormField>
        <FormField id="prm-coupon-to" label={t("schedule.validTo")} error={shown("valid_to")}>
          <Input id="prm-coupon-to" type="datetime-local" dir="ltr" value={values.valid_to} onChange={(event) => set("valid_to", event.target.value)} />
        </FormField>
      </div>
    </FormSheet>
  );
}

function CouponDetailSheet({
  id,
  onClose,
}: {
  id: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const showError = usePrmErrorToast();
  const canManage = useHeadOfficeCan(PRM.couponManage);
  const query = useCoupon(id);
  const update = useUpdateCoupon();
  const coupon = query.data;
  const [edit, setEdit] = useState<{ active: boolean; valid_to: string; max_redemptions: string; disabled_reason: string } | null>(null);
  const [tried, setTried] = useState(false);
  const values = edit ?? (coupon ? { active: coupon.status !== "disabled", valid_to: isoToLocal(coupon.valid_to), max_redemptions: coupon.max_redemptions ? String(coupon.max_redemptions) : "", disabled_reason: coupon.disabled_reason ?? "" } : null);
  const problems = values && coupon ? couponEditProblems({ max_redemptions: values.max_redemptions, disabled_reason: values.disabled_reason, used: usedOf(coupon) }) : {};
  const editable = canManage && coupon && ["active", "disabled"].includes(coupon.status);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={coupon ? <bdi dir="ltr">{coupon.code}</bdi> : t("coupons.code")}
      description={coupon ? t(`coupons.kinds.${coupon.coupon_kind}`, { defaultValue: coupon.coupon_kind }) : undefined}
      submitLabel={t("common.save")}
      submitDisabled={!editable || !edit}
      isSubmitting={update.isPending}
      isDirty={Boolean(edit)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (!coupon || !edit || Object.keys(problems).length) return;

        const to = localToIso(edit.valid_to);
        const body: Record<string, unknown> = { status: edit.active ? "active" : "disabled" };

        if (to) body.valid_to = to;
        if (edit.max_redemptions) body.max_redemptions = Number(edit.max_redemptions);
        if (!edit.active && edit.disabled_reason.trim()) body.disabled_reason = edit.disabled_reason.trim();

        try {
          await update.mutateAsync({ id: coupon.id, body });
          toast.success(t("coupons.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !coupon || !values ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div>
              <dt className="type-caption text-fg-secondary">{t("list.status")}</dt>
              <dd>
                <Badge variant={COUPON_TONE[coupon.status] ?? "neutral"}>{t(`coupons.status.${coupon.status}`, { defaultValue: coupon.status })}</Badge>
              </dd>
            </div>
            <div>
              <dt className="type-caption text-fg-secondary">{t("coupons.used")}</dt>
              <dd className="tabular-nums text-fg">{coupon.max_redemptions ? `${usedOf(coupon)} / ${coupon.max_redemptions}` : usedOf(coupon)}</dd>
            </div>
            {coupon.customer_name && (
              <div>
                <dt className="type-caption text-fg-secondary">{t("coupons.customer")}</dt>
                <dd className="text-fg">
                  <bdi>{coupon.customer_name}</bdi>
                </dd>
              </div>
            )}
            <div>
              <dt className="type-caption text-fg-secondary">{t("schedule.validFrom")}</dt>
              <dd className="text-fg">{coupon.valid_from ? formatDateTime(coupon.valid_from, lang) : t("detail.now")}</dd>
            </div>
          </dl>

          {editable && (
            <section className="space-y-3 rounded-card border border-border p-3">
              <label className="flex items-center justify-between gap-4 type-body-sm text-fg">
                <span>{t("coupons.activeSwitch")}</span>
                <Switch checked={values.active} onCheckedChange={(active) => setEdit({ ...values, active })} />
              </label>
              {!values.active && (
                <FormField id="prm-coupon-reason" label={t("coupons.disabledReason")} error={tried && problems.disabled_reason ? t(problems.disabled_reason) : undefined}>
                  <Textarea id="prm-coupon-reason" rows={2} maxLength={300} value={values.disabled_reason} onChange={(event) => setEdit({ ...values, disabled_reason: event.target.value })} />
                </FormField>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField id="prm-coupon-edit-to" label={t("schedule.validTo")}>
                  <Input id="prm-coupon-edit-to" type="datetime-local" dir="ltr" value={values.valid_to} onChange={(event) => setEdit({ ...values, valid_to: event.target.value })} />
                </FormField>
                <FormField id="prm-coupon-edit-max" label={t("coupons.maxRedemptions")} error={tried && problems.max_redemptions ? t(problems.max_redemptions) : undefined}>
                  <Input id="prm-coupon-edit-max" inputMode="numeric" dir="ltr" value={values.max_redemptions} onChange={(event) => setEdit({ ...values, max_redemptions: event.target.value })} />
                </FormField>
              </div>
            </section>
          )}

          <section className="space-y-2">
            <h3 className="type-label text-fg">{t("coupons.usage")}</h3>
            {(coupon.redemptions ?? []).length === 0 ? (
              <EmptyLine>{t("coupons.noUsage")}</EmptyLine>
            ) : (
              <TableScroll>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("reports.date")}</TableHead>
                      <TableHead>{t("common.branch")}</TableHead>
                      <TableHead>{t("coupons.customer")}</TableHead>
                      <TableHead className="text-end">{t("reports.discount")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(coupon.redemptions ?? []).map((row) => (
                      <TableRow key={row.id}>
                        <TableCell>{formatDateTime(row.redeemed_at ?? row.created_at ?? "", lang)}</TableCell>
                        <TableCell>{row.branch_name ?? "—"}</TableCell>
                        <TableCell>
                          <bdi>{row.customer_name ?? "—"}</bdi>
                        </TableCell>
                        <TableCell className="text-end tabular-nums">{row.discount_amount ? format(row.discount_amount) : "—"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableScroll>
            )}
          </section>
        </>
      )}
    </FormSheet>
  );
}

function BatchesList() {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const showError = usePrmErrorToast();
  const canGenerate = useHeadOfficeCan(PRM.couponGenerate);
  const names = usePromotionNames();
  const query = useBatches();
  const [creating, setCreating] = useState(false);
  const [exporting, setExporting] = useState<string | null>(null);
  const rows = query.data ?? [];

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-secondary">{t("batches.hint")}</p>
        {canGenerate && (
          <Button onClick={() => setCreating(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("batches.add")}
          </Button>
        )}
      </div>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("batches.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("batches.name")}</TableHead>
                <TableHead>{t("coupons.promotion")}</TableHead>
                <TableHead className="text-end">{t("batches.count")}</TableHead>
                <TableHead>{t("coupons.validTo")}</TableHead>
                <TableHead>{t("batches.created")}</TableHead>
                <TableHead className="text-end">
                  <span className="sr-only">{t("common.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold text-fg">
                    <bdi>{row.name}</bdi>
                    <span className="block type-caption font-normal text-fg-secondary">{t(`coupons.kinds.${row.coupon_kind}`, { defaultValue: row.coupon_kind })}</span>
                  </TableCell>
                  <TableCell>
                    <bdi>{row.promotion_name ?? names.byCode(row.promotion_code)}</bdi>
                  </TableCell>
                  <TableCell className="text-end tabular-nums">{typeof row.redeemed_count === "number" ? `${row.redeemed_count} / ${row.count}` : row.count.toLocaleString(lang)}</TableCell>
                  <TableCell>{row.valid_to ? formatDate(row.valid_to, lang) : "—"}</TableCell>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, lang) : "—"}</TableCell>
                  <TableCell className="text-end">
                    {canGenerate && (
                      <Button
                        variant="outline"
                        size="sm"
                        isLoading={exporting === row.id}
                        onClick={() => {
                          setExporting(row.id);
                          void exportBatch(row)
                            .then(() => toast.success(t("batches.exported")))
                            .catch(showError)
                            .finally(() => setExporting(null));
                        }}
                      >
                        <Download aria-hidden="true" className="size-4" />
                        {t("batches.export")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {creating && <BatchSheet onClose={() => setCreating(false)} />}
    </>
  );
}

function BatchSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const showError = usePrmErrorToast();
  const create = useCreateBatch();
  const [values, setValues] = useState<BatchValues>(EMPTY_BATCH);
  const [tried, setTried] = useState(false);
  const problems = batchProblems(values);
  const shown = (key: string) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof BatchValues>(key: K, value: BatchValues[K]) => setValues((current) => ({ ...current, [key]: value }));

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("batches.newTitle")}
      description={t("batches.newHint")}
      submitLabel={t("batches.generate")}
      isSubmitting={create.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(EMPTY_BATCH)}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(batchBody(values));
          toast.success(t("batches.created", { count: Number(values.count) }));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="prm-batch-name" label={t("batches.name")} required error={shown("name")}>
        <Input id="prm-batch-name" maxLength={150} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </FormField>
      <FormField id="prm-batch-promo" label={t("coupons.promotion")} required error={shown("promotion_code")}>
        <PromotionSelect label={t("coupons.promotion")} value={values.promotion_code} invalid={Boolean(shown("promotion_code"))} onChange={(value) => set("promotion_code", value)} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="prm-batch-count" label={t("batches.count")} required error={shown("count")}>
          <Input id="prm-batch-count" inputMode="numeric" dir="ltr" value={values.count} onChange={(event) => set("count", event.target.value)} />
        </FormField>
        <FormField id="prm-batch-kind" label={t("coupons.kind")}>
          <Select
            aria-label={t("coupons.kind")}
            dir={i18n.dir()}
            value={values.coupon_kind}
            onValueChange={(value) => set("coupon_kind", value as BatchValues["coupon_kind"])}
            options={(["single_use", "multi_use"] as const).map((value) => ({ value, label: t(`coupons.kinds.${value}`) }))}
          />
        </FormField>
        <FormField id="prm-batch-prefix" label={t("batches.prefix")} description={t("batches.prefixHint")} error={shown("prefix")}>
          <Input id="prm-batch-prefix" dir="ltr" maxLength={12} value={values.prefix} onChange={(event) => set("prefix", event.target.value.toUpperCase())} />
        </FormField>
        <FormField id="prm-batch-length" label={t("batches.codeLength")} error={shown("code_length")}>
          <Input id="prm-batch-length" inputMode="numeric" dir="ltr" value={values.code_length} onChange={(event) => set("code_length", event.target.value)} />
        </FormField>
        <FormField id="prm-batch-max" label={t("coupons.maxRedemptions")} error={shown("max_redemptions")}>
          <Input id="prm-batch-max" inputMode="numeric" dir="ltr" value={values.max_redemptions} onChange={(event) => set("max_redemptions", event.target.value)} />
        </FormField>
        <FormField id="prm-batch-per" label={t("coupons.maxPerCustomer")} error={shown("max_per_customer")}>
          <Input id="prm-batch-per" inputMode="numeric" dir="ltr" value={values.max_per_customer} onChange={(event) => set("max_per_customer", event.target.value)} />
        </FormField>
        <FormField id="prm-batch-from" label={t("schedule.validFrom")}>
          <Input id="prm-batch-from" type="datetime-local" dir="ltr" value={values.valid_from} onChange={(event) => set("valid_from", event.target.value)} />
        </FormField>
        <FormField id="prm-batch-to" label={t("schedule.validTo")} error={shown("valid_to")}>
          <Input id="prm-batch-to" type="datetime-local" dir="ltr" value={values.valid_to} onChange={(event) => set("valid_to", event.target.value)} />
        </FormField>
      </div>
      <InfoBanner tone="info" title={t("batches.sample", { sample: batchSample(values) })} />
    </FormSheet>
  );
}

/*
 * POST /coupons/validate — is this code good
 * at this branch? (No reserve: only a check.)
 */
function CheckSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const { t: tErrors } = useTranslation("errors");
  const lang = language();
  const { branches, selectedBranchId } = useBranchContext();
  const validate = useValidateCoupon();
  const [code, setCode] = useState("");
  const [branchId, setBranchId] = useState(selectedBranchId ?? branches[0]?.id ?? "");
  const [outcome, setOutcome] = useState<{ ok: boolean; message: string } | null>(null);

  const reason = (data: Record<string, unknown>) => {
    const reasonCode = String(data.reason_code ?? data.code ?? data.error_code ?? "");
    const arabic = typeof data.message_ar === "string" ? data.message_ar : "";

    if (lang.startsWith("ar") && arabic) return arabic;
    if (reasonCode && i18n.exists(`errors:server.${reasonCode}`)) return tErrors(`server.${reasonCode}`);

    return arabic || t("coupons.refused");
  };

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("coupons.check")}
      description={t("coupons.checkHint")}
      submitLabel={t("coupons.checkNow")}
      submitDisabled={code.trim().length < 3 || !branchId}
      isSubmitting={validate.isPending}
      isDirty={false}
      onSubmit={async () => {
        setOutcome(null);

        try {
          const data = ((await validate.mutateAsync({ code: code.trim().toUpperCase(), branch_id: branchId })) ?? {}) as Record<string, unknown>;
          const ok = data.valid !== false && data.is_valid !== false && data.ok !== false;

          setOutcome({ ok, message: ok ? t("coupons.valid") : reason(data) });
        } catch (error) {
          setOutcome({ ok: false, message: reason(toApiError(error).data as Record<string, unknown>) });
        }
      }}
    >
      <FormField id="prm-check-code" label={t("coupons.code")}>
        <Input id="prm-check-code" dir="ltr" autoFocus maxLength={60} value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} />
      </FormField>
      <FormField id="prm-check-branch" label={t("common.branch")}>
        <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId || undefined} onValueChange={setBranchId} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />
      </FormField>
      {outcome && <InfoBanner tone={outcome.ok ? "success" : "danger"} title={outcome.message} />}
    </FormSheet>
  );
}
