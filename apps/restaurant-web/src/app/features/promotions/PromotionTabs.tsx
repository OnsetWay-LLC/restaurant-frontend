import {
  useState,
} from "react";

import {
  Calculator,
  Play,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";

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
  DescriptionItem,
  DescriptionList,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Skeleton,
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
  FormSheet,
} from "../../templates/FormSheet";

import {
  useItems,
} from "../menu/items/items";

import {
  listOf,
} from "../pos/pos-logic";

import {
  PRM,
  useApprovals,
  useAudit,
  useDefinition,
  useMarginSimulation,
  usePreview,
  usePromotionReport,
  useRollback,
  useSimulations,
  useStartSimulation,
  useVersions,
  type Promotion,
  type Version,
} from "./promotions-common";

import {
  usePrmErrorToast,
} from "./promotions-errors";

import {
  language,
  useMenuNames,
} from "./promotions-hooks";

import {
  CHANNELS,
  budgetPercent,
  defaultRange,
  isSimulationDone,
  readApprovals,
  readMargin,
  readPerformance,
  readSimulation,
  reportRangeProblem,
  rollbackProblem,
  rowKey,
  simulationWindowProblem,
} from "./promotions.logic";

import {
  BranchesPicker,
  ChoicePills,
  EmptyLine,
  ItemsPicker,
  Stat,
  StatusBadge,
  TablePager,
  TableScroll,
} from "./promotions-ui";

// ---------- overview ----------
export function OverviewTab({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const { format } = useMoney();
  const lang = language();
  const definition = useDefinition(promotion.id);
  const names = useMenuNames();
  const { branches } = useBranchContext();
  const branchName = (id: string) => branches.find((branch) => branch.id === id)?.name ?? "…";
  const used = budgetPercent(promotion.budget_used, promotion.budget_amount);
  const def = definition.data;
  const eligible = (promotion.params?.eligible_items ?? {}) as { item_ids?: string[]; category_ids?: string[] };

  return (
    <div className="space-y-4">
      {promotion.rejection_reason && promotion.status === "rejected" && <InfoBanner tone="danger" title={t("detail.rejected")} description={promotion.rejection_reason} />}
      {promotion.paused_reason && promotion.status === "paused" && <InfoBanner tone="warning" title={t("detail.paused")} description={promotion.paused_reason} />}
      {used !== null && used >= 80 && <InfoBanner tone="warning" title={t("detail.budgetAlert", { percent: used })} />}

      <DescriptionList title={t("detail.summary")}>
        <DescriptionItem label={t("list.type")} value={t(`types.${promotion.promo_type}`, { defaultValue: promotion.promo_type })} />
        <DescriptionItem label={t("basics.applyOn")} value={promotion.apply_on === "item" ? t("basics.onItem") : t("basics.onOrder")} />
        <DescriptionItem label={t("schedule.validFrom")} value={promotion.valid_from ? formatDateTime(promotion.valid_from, lang) : t("detail.now")} />
        <DescriptionItem label={t("schedule.validTo")} value={promotion.valid_to ? formatDateTime(promotion.valid_to, lang) : t("detail.open")} />
        <DescriptionItem label={t("review.coupon")} value={promotion.requires_coupon ? t("common.yes") : t("common.no")} />
        <DescriptionItem label={t("list.version")} value={promotion.version_no ? t("list.versionNo", { no: promotion.version_no }) : "—"} />
        {promotion.budget_amount && <DescriptionItem label={t("limitTypes.budget_amount")} value={`${format(promotion.budget_used ?? 0)} / ${format(promotion.budget_amount)}`} />}
        <DescriptionItem label={t("review.items")} value={eligible.item_ids?.length || eligible.category_ids?.length ? [...(eligible.item_ids ?? []).map(names.item), ...(eligible.category_ids ?? []).map(names.category)].join("، ") : t("review.allMenu")} />
      </DescriptionList>

      {promotion.description && <p className="rounded-card border border-border bg-surface p-4 type-body-sm text-fg">{promotion.description}</p>}

      {definition.isError ? (
        <QueryErrorState error={definition.error} onRetry={() => void definition.refetch()} />
      ) : !def ? (
        <Skeleton className="h-40 w-full" />
      ) : (
        <DescriptionList title={t("detail.definition")}>
          <DescriptionItem label={t("review.conditions")} value={t("review.conditionsCount", { count: def.rules.reduce((sum, rule) => sum + countLeaves(rule.root), 0) })} />
          <DescriptionItem label={t("review.benefits")} value={def.rules.flatMap((rule) => rule.benefits.map((benefit) => t(`benefitTypes.${String(benefit.benefit_type)}`, { defaultValue: "—" }))).join("، ") || "—"} />
          <DescriptionItem label={t("where.channels")} value={def.scope.all_channels ? t("where.allChannels") : def.scope.channels.map((value) => t(`channels.${value}`, { defaultValue: value })).join("، ")} />
          <DescriptionItem label={t("where.branches")} value={def.scope.all_branches ? t("where.allBranches") : def.scope.branch_ids.map(branchName).join("، ")} />
          <DescriptionItem label={t("limits.title")} value={def.limits.length ? def.limits.map((row) => `${t(`limitTypes.${String(row.limit_type)}`, { defaultValue: "—" })}: ${String(row.limit_value ?? "")}`).join(" · ") : t("limits.none")} />
          <DescriptionItem label={t("stacking.exclusivity")} value={def.stacking.exclusivity ? t(`stacking.modes.${def.stacking.exclusivity}`, { defaultValue: "—" }) : "—"} />
        </DescriptionList>
      )}
    </div>
  );
}

function countLeaves(root: unknown): number {
  if (!root || typeof root !== "object") return 0;

  const box = root as { op?: string; children?: unknown[] };

  return box.op ? (box.children ?? []).reduce<number>((sum, child) => sum + countLeaves(child), 0) : 1;
}

// ---------- approvals ----------
export function ApprovalsTab({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const query = useApprovals(promotion.id);

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (query.data === undefined) return <Skeleton className="h-32 w-full" />;

  const approvals = readApprovals(query.data);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <Badge variant={approvals.operationsDone ? "success" : "neutral"}>{t(approvals.operationsDone ? "approvals.opsDone" : "approvals.opsWaiting")}</Badge>
        {approvals.needsFinance && <Badge variant={approvals.financeDone ? "success" : "warning"}>{t(approvals.financeDone ? "approvals.financeDone" : "approvals.financeWaiting")}</Badge>}
      </div>
      {approvals.needsFinance && <p className="type-caption text-fg-secondary">{t("approvals.financeHint")}</p>}
      {approvals.rows.length === 0 ? (
        <EmptyLine>{t("approvals.none")}</EmptyLine>
      ) : (
        <ul className="space-y-2">
          {approvals.rows.map((row, index) => (
            <li key={`${row.stage}-${index}`} className="rounded-card border border-border bg-surface p-3 type-body-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-fg">{t(row.stage.includes("finance") ? "approvals.finance" : row.stage.includes("reject") ? "approvals.rejection" : "approvals.operations")}</span>
                <span className="type-caption text-fg-secondary">{row.at ? formatDateTime(row.at, lang) : ""}</span>
              </div>
              {row.by && <p className="type-caption text-fg-secondary">{t("approvals.by", { name: row.by })}</p>}
              {row.comment && <p className="mt-1 text-fg">{row.comment}</p>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ---------- versions ----------
export function VersionsTab({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const showError = usePrmErrorToast();
  const canRollback = useHeadOfficeCan(PRM.rollback);
  const query = useVersions(promotion.id);
  const rollback = useRollback();
  const [target, setTarget] = useState<Version | null>(null);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = rollbackProblem(reason);

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-32 w-full" />;

  const rows = [...query.data].sort((a, b) => b.version_no - a.version_no);

  return (
    <>
      {rows.length === 0 ? (
        <EmptyLine>{t("versions.none")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("list.version")}</TableHead>
                <TableHead>{t("list.status")}</TableHead>
                <TableHead>{t("versions.created")}</TableHead>
                <TableHead>{t("versions.published")}</TableHead>
                <TableHead className="text-end">
                  <span className="sr-only">{t("common.actions")}</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="tabular-nums">
                    {t("list.versionNo", { no: row.version_no })}
                    {row.id === promotion.id && <span className="ms-2 type-caption text-fg-secondary">{t("versions.thisOne")}</span>}
                  </TableCell>
                  <TableCell>
                    <StatusBadge status={row.status} />
                  </TableCell>
                  <TableCell>
                    {row.created_at ? formatDateTime(row.created_at, lang) : "—"}
                    {row.created_by_name && <span className="block type-caption text-fg-secondary">{row.created_by_name}</span>}
                  </TableCell>
                  <TableCell>{row.published_at ? formatDateTime(row.published_at, lang) : "—"}</TableCell>
                  <TableCell className="text-end">
                    {canRollback && row.id !== promotion.id && row.published_at && (
                      <Button variant="outline" size="sm" onClick={() => setTarget(row)}>
                        <RotateCcw aria-hidden="true" className="size-4" />
                        {t("versions.rollback")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {target && (
        <FormSheet
          open
          onOpenChange={() => setTarget(null)}
          title={t("versions.rollbackTitle", { no: target.version_no })}
          description={t("versions.rollbackHint")}
          submitLabel={t("versions.rollback")}
          isSubmitting={rollback.isPending}
          isDirty={Boolean(reason)}
          onSubmit={async () => {
            setTried(true);

            if (problem) return;

            try {
              await rollback.mutateAsync({ id: promotion.id, versionId: target.id, reason: reason.trim() });
              toast.success(t("versions.rolledBack"));
              setTarget(null);
              setReason("");
            } catch (error) {
              showError(error);
            }
          }}
        >
          <FormField id="prm-rollback-reason" label={t("actions.reason")} required error={tried && problem ? t(problem) : undefined}>
            <Textarea id="prm-rollback-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </FormField>
        </FormSheet>
      )}
    </>
  );
}

// ---------- simulation & margin (§5) ----------
export function SimulationTab({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const showError = usePrmErrorToast();
  const margin = useMarginSimulation();
  const start = useStartSimulation();
  const [marginBranches, setMarginBranches] = useState<string[]>([]);
  const range = defaultRange();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [simBranches, setSimBranches] = useState<string[]>([]);
  const [channels, setChannels] = useState<string[]>([]);
  const [tried, setTried] = useState(false);
  const listQuery = useSimulations(promotion.id, true, false);
  const running = (listQuery.data ?? []).some((row) => !isSimulationDone(row.status));
  const polled = useSimulations(promotion.id, running, running);
  const simulations = (polled.data ?? listQuery.data ?? []).map(readSimulation);
  const windowProblem = simulationWindowProblem(from, to);
  const result = margin.data ? readMargin(margin.data) : null;
  const percent = (value: string) => (value ? `${Number(value).toLocaleString(lang, { maximumFractionDigits: 2 })}%` : "—");

  return (
    <div className="space-y-6">
      <section className="space-y-3 rounded-card border border-border bg-surface p-4">
        <div>
          <h3 className="type-body font-semibold text-fg">{t("simulation.marginTitle")}</h3>
          <p className="type-caption text-fg-secondary">{t("simulation.marginHint")}</p>
        </div>
        <FormField id="prm-margin-branches" label={t("simulation.branches")} description={t("simulation.branchesHint")}>
          <BranchesPicker label={t("simulation.branches")} value={marginBranches} onChange={setMarginBranches} />
        </FormField>
        <Button variant="outline" isLoading={margin.isPending} onClick={() => void margin.mutateAsync({ id: promotion.id, branchIds: marginBranches }).catch(showError)}>
          <Calculator aria-hidden="true" className="size-4" />
          {t("simulation.runMargin")}
        </Button>
        {result && (
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <Stat label={t("simulation.marginBefore")} value={percent(result.marginBefore)} />
              <Stat label={t("simulation.marginAfter")} value={percent(result.marginAfter)} hint={result.minMargin ? t("simulation.minMargin", { value: percent(result.minMargin) }) : undefined} />
              <Stat label={t("simulation.discountCost")} value={result.discountCost ? format(result.discountCost) : "—"} />
            </div>
            {(result.breached || result.action === "block") && <InfoBanner tone={result.action === "block" ? "danger" : "warning"} title={t(`simulation.breach.${result.action || "warn"}`, { defaultValue: t("simulation.breach.warn") })} />}
            <p className="type-caption text-fg-secondary">{t("simulation.upperBound")}</p>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-card border border-border bg-surface p-4">
        <div>
          <h3 className="type-body font-semibold text-fg">{t("simulation.historyTitle")}</h3>
          <p className="type-caption text-fg-secondary">{t("simulation.historyHint")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField id="prm-sim-from" label={t("rule.from")} required>
            <Input id="prm-sim-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
          </FormField>
          <FormField id="prm-sim-to" label={t("rule.to")} required error={tried && windowProblem ? t(windowProblem) : undefined}>
            <Input id="prm-sim-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
          </FormField>
        </div>
        <FormField id="prm-sim-branches" label={t("simulation.branches")} description={t("simulation.branchesHint")}>
          <BranchesPicker label={t("simulation.branches")} value={simBranches} onChange={setSimBranches} />
        </FormField>
        <FormField id="prm-sim-channels" label={t("where.channels")} description={t("simulation.channelsHint")}>
          <ChoicePills label={t("where.channels")} value={channels} onChange={setChannels} options={CHANNELS.map((value) => ({ value, label: t(`channels.${value}`) }))} />
        </FormField>
        <Button
          isLoading={start.isPending}
          disabled={running}
          onClick={() => {
            setTried(true);

            if (windowProblem) return;

            void start
              .mutateAsync({ id: promotion.id, body: { window_from: from, window_to: to, ...(simBranches.length ? { branch_ids: simBranches } : {}), ...(channels.length ? { channels } : {}) } })
              .then(() => toast.success(t("simulation.started")))
              .catch(showError);
          }}
        >
          <Play aria-hidden="true" className="size-4" />
          {running ? t("simulation.running") : t("simulation.start")}
        </Button>

        {simulations.length === 0 ? (
          <EmptyLine>{t("simulation.none")}</EmptyLine>
        ) : (
          <TableScroll>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("simulation.window")}</TableHead>
                  <TableHead>{t("list.status")}</TableHead>
                  <TableHead className="text-end">{t("simulation.orders")}</TableHead>
                  <TableHead className="text-end">{t("simulation.matched")}</TableHead>
                  <TableHead className="text-end">{t("simulation.discount")}</TableHead>
                  <TableHead className="text-end">{t("simulation.marginImpact")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {simulations.map((row, index) => (
                  <TableRow key={row.id || index}>
                    <TableCell className="whitespace-nowrap">{row.from && row.to ? t("list.period", { from: formatDate(row.from, lang), to: formatDate(row.to, lang) }) : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={!isSimulationDone(row.status) ? "info" : ["failed", "error"].includes(row.status) ? "danger" : "success"}>{t(`simulation.status.${row.status}`, { defaultValue: row.status })}</Badge>
                      {row.error && <span className="block type-caption text-danger">{row.error}</span>}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{row.orders || "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{row.matched || "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{row.discount ? format(row.discount) : "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{row.marginImpact ? format(row.marginImpact) : "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </section>

      <BasketPreview promotion={promotion} />
    </div>
  );
}

/*
 * POST /promotions/preview — try the promotion
 * (even a draft) on a sample basket.
 */
function BasketPreview({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const showError = usePrmErrorToast();
  const { branches, selectedBranchId } = useBranchContext();
  const preview = usePreview();
  const items = useItems({ limit: 200 });
  const names = useMenuNames();
  const [branchId, setBranchId] = useState(selectedBranchId ?? branches[0]?.id ?? "");
  const [picked, setPicked] = useState<string[]>([]);
  const [lines, setLines] = useState<{ key: string; itemId: string; qty: string }[]>([]);
  const [couponCode, setCouponCode] = useState("");
  const byId = new Map((items.data?.items ?? []).map((item) => [item.id, item]));
  const result = (preview.data ?? null) as Record<string, unknown> | null;
  const outcome = (result?.result ?? result ?? {}) as Record<string, unknown>;
  const discount = String(outcome.total_discount ?? outcome.discount_total ?? outcome.discount_amount ?? "");
  const hints = listOf<Record<string, unknown>>(outcome.hints);

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div>
        <h3 className="type-body font-semibold text-fg">{t("preview.title")}</h3>
        <p className="type-caption text-fg-secondary">{t("preview.hint")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="prm-preview-branch" label={t("common.branch")}>
          <Select aria-label={t("common.branch")} dir={i18n.dir()} value={branchId || undefined} onValueChange={setBranchId} options={branches.map((branch) => ({ value: branch.id, label: branch.name }))} />
        </FormField>
        {promotion.requires_coupon && (
          <FormField id="prm-preview-coupon" label={t("preview.coupon")}>
            <Input id="prm-preview-coupon" dir="ltr" value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} />
          </FormField>
        )}
      </div>
      <FormField id="prm-preview-items" label={t("preview.items")}>
        <ItemsPicker
          id="prm-preview-items"
          label={t("preview.items")}
          value={picked}
          max={20}
          onChange={(ids) => {
            const added = ids.filter((id) => !picked.includes(id));

            setPicked(ids);
            setLines((current) => [...current.filter((line) => ids.includes(line.itemId)), ...added.map((itemId) => ({ key: rowKey("pl"), itemId, qty: "1" }))]);
          }}
        />
      </FormField>
      {lines.length > 0 && (
        <ul className="space-y-2">
          {lines.map((line) => (
            <li key={line.key} className="flex items-center justify-between gap-3">
              <bdi className="min-w-0 truncate type-body-sm text-fg">{names.item(line.itemId)}</bdi>
              <div className="flex items-center gap-2">
                <span className="type-caption text-fg-secondary tabular-nums">{format(byId.get(line.itemId)?.base_price ?? 0)}</span>
                <Input aria-label={t("preview.qtyFor", { name: names.item(line.itemId) })} className="w-20" inputMode="numeric" dir="ltr" value={line.qty} onChange={(event) => setLines((current) => current.map((other) => (other.key === line.key ? { ...other, qty: event.target.value } : other)))} />
                <IconButton type="button" variant="ghost" size="sm" aria-label={t("common.remove")} icon={<Trash2 className="text-danger" />} onClick={() => setPicked((current) => current.filter((id) => id !== line.itemId))} />
              </div>
            </li>
          ))}
        </ul>
      )}
      <Button
        variant="outline"
        isLoading={preview.isPending}
        disabled={!branchId || !lines.length}
        onClick={() => {
          const cart = {
            branch_id: branchId,
            lines: lines.map((line, index) => {
              const item = byId.get(line.itemId);

              return { line_no: index + 1, menu_item_id: line.itemId, quantity: String(Math.max(1, Number(line.qty) || 1)), unit_price: String(item?.base_price ?? "0"), ...(item?.category_id ? { category_id: item.category_id } : {}) };
            }),
            ...(couponCode.trim() ? { coupon_codes: [couponCode.trim()] } : {}),
          };

          void preview.mutateAsync({ promotion_id: promotion.id, cart }).catch(showError);
        }}
      >
        <Plus aria-hidden="true" className="size-4" />
        {t("preview.run")}
      </Button>
      {result && (
        <div className="space-y-2 rounded-card bg-surface-muted p-3">
          <p className="type-body font-semibold text-fg">{discount && Number(discount) > 0 ? t("preview.saves", { amount: format(discount) }) : t("preview.noDiscount")}</p>
          {hints.map((hint, index) => (
            <p key={index} className="type-caption text-fg-secondary">
              {String((lang.startsWith("ar") ? hint.message_ar : hint.message_en) ?? hint.message ?? hint.message_ar ?? "")}
            </p>
          ))}
        </div>
      )}
      {(items.data?.items ?? []).length === 0 && !items.isPending && <p className="type-caption text-fg-secondary">{t("preview.noMenu")}</p>}
    </section>
  );
}

// ---------- performance (§7) ----------
export function PerformanceTab({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const { format } = useMoney();
  const range = defaultRange();
  const [from, setFrom] = useState(range.from);
  const [to, setTo] = useState(range.to);
  const [granularity, setGranularity] = useState("day");
  const problem = reportRangeProblem(from, to);
  const params = { from, to, granularity };
  const summary = usePromotionReport(promotion.id, "performance", params, !problem);
  const series = usePromotionReport(promotion.id, "timeseries", params, !problem);
  const usage = usePromotionReport(promotion.id, "usage", { from, to, limit: 50 }, !problem);
  const total = readPerformance((summary.data as Record<string, unknown> | undefined)?.summary ?? summary.data);
  const points = listOf<unknown>(series.data).map(readPerformance);
  const usageRows = listOf<Record<string, unknown>>(usage.data);
  const max = Math.max(1, ...points.map((row) => Number(row.discount) || 0));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <FormField id="prm-perf-from" label={t("rule.from")}>
          <Input id="prm-perf-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="prm-perf-to" label={t("rule.to")} error={problem ? t(problem) : undefined}>
          <Input id="prm-perf-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
        </FormField>
        <Select aria-label={t("reports.granularity")} dir={i18n.dir()} value={granularity} onValueChange={setGranularity} options={["day", "week", "month"].map((value) => ({ value, label: t(`reports.by.${value}`) }))} />
      </div>
      {summary.isError ? (
        <QueryErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : !summary.data ? (
        <Skeleton className="h-24 w-full" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label={t("reports.redemptions")} value={Number(total.redemptions).toLocaleString(lang)} />
          <Stat label={t("reports.discount")} value={format(total.discount)} />
          <Stat label={t("reports.gross")} value={total.gross ? format(total.gross) : "—"} hint={t("reports.grossHint")} />
        </div>
      )}
      {points.length > 0 && (
        <section className="space-y-2 rounded-card border border-border bg-surface p-4" aria-label={t("reports.timeline")}>
          <h3 className="type-label text-fg">{t("reports.timeline")}</h3>
          <ul className="space-y-1.5">
            {points.map((row, index) => (
              <li key={row.period || index} className="grid grid-cols-[6rem_1fr_auto] items-center gap-2 type-caption">
                <span className="text-fg-secondary">{row.period ? formatDate(row.period, lang) : "—"}</span>
                <span className="h-2 rounded-full bg-surface-muted">
                  <span className="block h-2 rounded-full bg-brand-primary" style={{ width: `${Math.round(((Number(row.discount) || 0) / max) * 100)}%` }} />
                </span>
                <span className="tabular-nums text-fg">{format(row.discount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="space-y-2">
        <h3 className="type-label text-fg">{t("reports.usage")}</h3>
        {usageRows.length === 0 ? (
          <EmptyLine>{t("reports.noUsage")}</EmptyLine>
        ) : (
          <TableScroll>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("reports.date")}</TableHead>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead>{t("reports.order")}</TableHead>
                  <TableHead className="text-end">{t("reports.discount")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {usageRows.map((row, index) => (
                  <TableRow key={String(row.id ?? index)}>
                    <TableCell>{row.created_at ? formatDateTime(String(row.created_at), lang) : "—"}</TableCell>
                    <TableCell>{String(row.branch_name ?? "—")}</TableCell>
                    <TableCell className="tabular-nums">{row.order_no !== undefined && row.order_no !== null ? `#${String(row.order_no)}` : "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{format(String(row.discount_amount ?? row.amount ?? 0))}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableScroll>
        )}
      </section>
    </div>
  );
}

// ---------- audit (§7) ----------
const AUDIT_LIMIT = 50;

export function AuditTab({
  promotion,
}: {
  promotion: Promotion;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const lang = language();
  const [page, setPage] = useState(1);
  const query = useAudit(promotion.id, { page, limit: AUDIT_LIMIT });

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-32 w-full" />;

  return (
    <div className="space-y-3">
      {query.data.items.length === 0 ? (
        <EmptyLine>{t("audit.none")}</EmptyLine>
      ) : (
        <ol className="space-y-2">
          {query.data.items.map((row) => (
            <li key={row.id} className="rounded-card border border-border bg-surface p-3 type-body-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold text-fg">{t(`audit.actions.${row.action}`, { defaultValue: t("audit.change") })}</span>
                <span className="type-caption text-fg-secondary">{formatDateTime(row.created_at, lang)}</span>
              </div>
              {(row.actor_name || row.user_name) && <p className="type-caption text-fg-secondary">{t("approvals.by", { name: row.actor_name ?? row.user_name })}</p>}
              {row.from_status && row.to_status && (
                <p className="mt-1 flex flex-wrap items-center gap-1">
                  <StatusBadge status={row.from_status} />→<StatusBadge status={row.to_status} />
                </p>
              )}
              {(row.reason || row.note) && <p className="mt-1 text-fg">{row.reason ?? row.note}</p>}
            </li>
          ))}
        </ol>
      )}
      <TablePager page={page} total={query.data.total} limit={AUDIT_LIMIT} onPage={setPage} />
    </div>
  );
}
