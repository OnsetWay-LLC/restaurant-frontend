import {
  useState,
} from "react";

import {
  Eye,
  HandHeart,
  Plus,
  Settings2,
  Trash2,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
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
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useAllPositions,
} from "../hr/positions/positions.queries";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useCreateTipDistribution,
  usePreviewTipDistribution,
  useSaveTipSettings,
  useTipDistributions,
  useTipSettings,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  distributionBody,
  distributionProblems,
  pageCount,
  sharesOf,
  TIP_STATUS_TONE,
  tipSettingsBody,
  tipSettingsProblems,
  tipTotals,
  weightsTotal,
  type DistributionValues,
  type TipSettingsValues,
} from "./pos-logic";

import type {
  TipDistribution,
  TipMethod,
  TipSettings,
} from "./pos-types";

import {
  BranchSelect,
} from "./pos-ui";

const METHODS: TipMethod[] = ["equal", "by_hours_worked", "by_role_weight"];

function SettingsForm({
  branchId,
  data,
  onClose,
}: {
  branchId: string;
  data: TipSettings | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveTipSettings();
  const positions = useAllPositions();
  const [values, setValues] = useState<TipSettingsValues>({
    method: data?.method ?? "equal",
    includeServiceCharge: data?.include_service_charge ?? false,
    weights: (data?.role_weights ?? []).map((row) => ({ positionId: row.position_id, percent: String(Number(row.weight_percent)) })),
  });
  const [tried, setTried] = useState(false);
  const [dirty, setDirty] = useState(false);
  const problems = tipSettingsProblems(values);
  const total = weightsTotal(values.weights);
  const set = (patch: Partial<TipSettingsValues>) => {
    setValues({ ...values, ...patch });
    setDirty(true);
  };
  const setWeight = (index: number, patch: Partial<TipSettingsValues["weights"][number]>) => set({ weights: values.weights.map((row, at) => (at === index ? { ...row, ...patch } : row)) });
  const positionOptions = (positions.data ?? []).filter((row) => row.active || values.weights.some((weight) => weight.positionId === row.id)).map((row) => ({ value: row.id, label: row.title }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("tipDist.settings")}
      description={t("tipDist.settingsHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (problems.weights || Object.keys(problems.rows).length) return;

        try {
          await save.mutateAsync(tipSettingsBody(branchId, values));
          toast.success(t("tipDist.settingsSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="tip-method" label={t("tipDist.method")} description={t(`tipDist.methods.${values.method}Hint`)}>
        <Select aria-label={t("tipDist.method")} dir={i18n.dir()} value={values.method} onValueChange={(value) => set({ method: value as TipMethod })} options={METHODS.map((value) => ({ value, label: t(`tipDist.methods.${value}`) }))} />
      </FormField>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("tipDist.includeService")}
          <span className="block type-caption text-fg-secondary">{t("tipDist.includeServiceHint")}</span>
        </span>
        <Switch checked={values.includeServiceCharge} onCheckedChange={(includeServiceCharge) => set({ includeServiceCharge })} />
      </label>
      {values.method === "by_role_weight" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="type-body-sm font-semibold text-fg">{t("tipDist.weights")}</p>
            <Badge variant={total === 100 ? "success" : "warning"}>{t("tipDist.weightsTotal", { total: total.toLocaleString(i18n.resolvedLanguage) })}</Badge>
          </div>
          {values.weights.map((row, index) => (
            <div key={index} className="space-y-1">
            <div className="flex flex-col gap-2 rounded-card border border-border p-3 sm:flex-row sm:items-start">
              <div className="min-w-0 flex-1">
                <Select aria-label={t("tipDist.position")} dir={i18n.dir()} value={row.positionId} placeholder={t("tipDist.choosePosition")} onValueChange={(positionId) => setWeight(index, { positionId })} options={positionOptions} />
              </div>
              <div className="flex items-center gap-2">
                <div className="w-28">
                  <Input aria-label={t("tipDist.weight")} inputMode="decimal" dir="ltr" value={row.percent} onChange={(event) => setWeight(index, { percent: event.target.value })} />
                </div>
                <span className="type-body-sm text-fg-secondary">%</span>
                <IconButton variant="ghost" aria-label={t("tipDist.removeWeight")} icon={<Trash2 />} onClick={() => set({ weights: values.weights.filter((_, at) => at !== index) })} />
              </div>
            </div>
            {tried && problems.rows[index] && <p className="type-caption text-danger">{t(problems.rows[index])}</p>}
            </div>
          ))}
          {tried && problems.weights && <InfoBanner tone="danger" title={t(problems.weights)} />}
          <Button variant="outline" size="sm" onClick={() => set({ weights: [...values.weights, { positionId: "", percent: "" }] })}>
            <Plus aria-hidden="true" className="size-4" />
            {t("tipDist.addWeight")}
          </Button>
        </div>
      )}
    </FormSheet>
  );
}

function SettingsSheet({
  branchId,
  onClose,
}: {
  branchId: string;
  onClose: () => void;
}) {
  const settings = useTipSettings(branchId);

  if (settings.isPending) return <FormSheetLoading onClose={onClose} />;

  return <SettingsForm branchId={branchId} data={settings.isError ? null : (settings.data ?? null)} onClose={onClose} />;
}

function FormSheetLoading({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");

  return (
    <FormSheet open onOpenChange={onClose} title={t("tipDist.settings")} submitLabel={t("common.save")} submitDisabled isSubmitting={false} isDirty={false} size="md" onSubmit={async () => undefined}>
      <Skeleton className="h-40 w-full" />
    </FormSheet>
  );
}

function NewDistributionSheet({
  branchId,
  onClose,
}: {
  branchId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const navigate = useNavigate();
  const showError = usePosErrorToast();
  const create = useCreateTipDistribution();
  const preview = usePreviewTipDistribution();
  const [values, setValues] = useState<DistributionValues>({ start: "", end: "", payrollMonth: "", notes: "" });
  const [tried, setTried] = useState(false);
  const problems = distributionProblems(values);
  const invalid = Object.keys(problems).length > 0;
  const set = (patch: Partial<DistributionValues>) => {
    setValues({ ...values, ...patch });
    preview.reset();
  };
  const shares = sharesOf(preview.data?.shares ?? preview.data);
  const totals = tipTotals(preview.data);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("tipDist.add")}
      description={t("tipDist.addHint")}
      submitLabel={t("tipDist.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.start || values.end || values.payrollMonth || values.notes)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (invalid) return;

        try {
          const made = await create.mutateAsync(distributionBody(branchId, values));

          toast.success(t("tipDist.created"));
          onClose();
          if (made?.id) navigate(`/pos/tip-distributions/${made.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="dist-start" label={t("common.from")} required error={tried && problems.range ? t(problems.range) : undefined}>
          <Input id="dist-start" type="date" dir="ltr" value={values.start} onChange={(event) => set({ start: event.target.value })} />
        </FormField>
        <FormField id="dist-end" label={t("common.to")} required>
          <Input id="dist-end" type="date" dir="ltr" value={values.end} onChange={(event) => set({ end: event.target.value })} />
        </FormField>
      </div>
      <FormField id="dist-month" label={t("tipDist.payrollMonth")} description={t("tipDist.payrollMonthHint")} error={tried && problems.payrollMonth ? t(problems.payrollMonth) : undefined}>
        <div className="sm:max-w-[14rem]">
          <Input id="dist-month" type="month" dir="ltr" value={values.payrollMonth} onChange={(event) => set({ payrollMonth: event.target.value })} />
        </div>
      </FormField>
      <FormField id="dist-notes" label={t("tipDist.notes")} error={tried && problems.notes ? t(problems.notes) : undefined}>
        <Textarea id="dist-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
      </FormField>
      <div className="flex justify-end">
        <Button
          variant="outline"
          disabled={preview.isPending}
          onClick={() => {
            setTried(true);

            if (invalid) return;

            preview.mutate(distributionBody(branchId, values), { onError: showError });
          }}
        >
          <Eye aria-hidden="true" className="size-4" />
          {preview.isPending ? t("tipDist.previewing") : t("tipDist.preview")}
        </Button>
      </div>
      {preview.data && (
        <div className="space-y-3 rounded-card border border-border p-3">
          <p className="type-body-sm text-fg">{t("tipDist.previewTotal", { total: format(totals.total), tips: format(totals.tips), service: format(totals.service) })}</p>
          {shares.length === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("tipDist.noShares")}</p>
          ) : (
            <ul className="divide-y divide-border">
              {shares.map((row) => (
                <li key={row.key} className="flex items-center justify-between gap-3 py-2 type-body-sm">
                  <bdi className="min-w-0 truncate text-fg">{row.name}</bdi>
                  <span className="tabular-nums font-semibold text-fg">{format(row.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * TIP DISTRIBUTION — /pos/tip-distributions
 * (W3 §5)
 * ==========================================
 *
 * The tips (and, if chosen, the service charge)
 * of a period, shared out between the staff
 * equally, by hours worked or by role weight.
 * Once approved, each share goes into the payroll
 * of the chosen month.
 */
export function TipDistributionsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canManage = useCan(POS.tipManage);
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const query = useTipDistributions({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, page, limit: 50 });
  const [sheet, setSheet] = useState<"settings" | "new" | null>(null);
  const rows: TipDistribution[] = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("tipDist.title")}
        description={t("tipDist.description")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" disabled={!branchId} onClick={() => setSheet("settings")}>
                <Settings2 aria-hidden="true" className="size-4" />
                {t("tipDist.settings")}
              </Button>
              <Button disabled={!branchId} onClick={() => setSheet("new")}>
                <Plus aria-hidden="true" className="size-4" />
                {t("tipDist.add")}
              </Button>
            </div>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
            <div className="w-full sm:max-w-[12rem]">
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...(["draft", "approved", "cancelled"] as const).map((value) => ({ value, label: t(`tipDist.statuses.${value}`) }))]} />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all"}
        onClearFilters={() => setStatus("all")}
        isEmpty={rows.length === 0}
        empty={{ icon: <HandHeart aria-hidden="true" className="size-6" />, title: t("tipDist.empty"), description: t("tipDist.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 50), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("tipDist.period")}</TableHead>
                <TableHead>{t("tipDist.payrollMonth")}</TableHead>
                <TableHead>{t("tipDist.total")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/pos/tip-distributions/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                      {t("tipDist.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) })}
                    </Link>
                  </TableCell>
                  <TableCell><bdi dir="ltr">{row.payroll_month ?? "—"}</bdi></TableCell>
                  <TableCell className="tabular-nums font-semibold">{format(tipTotals(row).total)}</TableCell>
                  <TableCell><Badge variant={TIP_STATUS_TONE[row.status] ?? "neutral"}>{t(`tipDist.statuses.${row.status}`)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {sheet === "settings" && <SettingsSheet branchId={branchId} onClose={() => setSheet(null)} />}
      {sheet === "new" && <NewDistributionSheet branchId={branchId} onClose={() => setSheet(null)} />}
    </>
  );
}
