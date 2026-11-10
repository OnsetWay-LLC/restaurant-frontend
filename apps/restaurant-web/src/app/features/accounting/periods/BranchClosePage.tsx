import {
  useMemo,
  useState,
} from "react";

import {
  Building2,
  GitBranch,
  Lock,
  LockOpen,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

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
  Checkbox,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  formatDay,
  formatMonth,
  todayDay,
} from "../../../lib/calendar-day";

import {
  usePeriods,
} from "../accounting.queries";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  ORG_PERIOD,
  useCloseBranchPeriod,
  useClosureAdjustments,
  useClosureTree,
  useReopenBranchPeriod,
  useReopenMaxDays,
} from "./branch-close.api";

import {
  canCloseNode,
  canReopenNode,
  closureStatusKey,
  closureTone,
  flattenTree,
  namesOf,
  reopenProblem,
  type ClosureNode,
} from "./branch-close.logic";

/*
 * ==========================================
 * BRANCH PERIOD CLOSE — /accounting/branch-close
 * ==========================================
 *
 * Z2 §4 (BR-ORG-13/14/15): each branch closes
 * its month, children before parents, the head
 * office last — which closes the company
 * period. Reopening needs a reason and the day
 * it will be closed again.
 */
export function BranchClosePage() {
  const { t } = useTranslation("restaurant/accounting");
  const locale = i18n.resolvedLanguage ?? "en";
  const canClose = useCan(ORG_PERIOD.close);
  const canReopen = useCan(ORG_PERIOD.reopen);
  const periods = usePeriods(undefined);
  const list = useMemo(() => periods.data?.periods ?? [], [periods.data]);
  const [periodId, setPeriodId] = useState("");
  const today = todayDay();
  const fallback = list.filter((row) => row.endDate < today).at(-1) ?? list[0];
  const selected = periodId || fallback?.id || "";
  const tree = useClosureTree(selected || undefined);
  const rows = useMemo(() => flattenTree(tree.data ?? []), [tree.data]);
  const [closing, setClosing] = useState<ClosureNode | null>(null);
  const [reopening, setReopening] = useState<ClosureNode | null>(null);
  const [adjusting, setAdjusting] = useState<ClosureNode | null>(null);
  const loadError = tree.isError ? toApiError(tree.error) : null;

  return (
    <section className="space-y-5">
      <PageHeader title={t("branchClose.title")} description={t("branchClose.description")} />

      <div className="w-full sm:w-64">
        <Select
          aria-label={t("branchClose.period")}
          dir={i18n.dir()}
          value={selected}
          placeholder={t("branchClose.period")}
          onValueChange={setPeriodId}
          options={list.map((row) => ({ value: row.id, label: formatMonth(row.startDate, locale) }))}
        />
      </div>

      <InfoBanner tone="info" title={t("branchClose.orderTitle")} description={t("branchClose.orderHint")} />

      {tree.isLoading || periods.isLoading ? (
        <Skeleton className="h-40 w-full" />
      ) : loadError ? (
        <InfoBanner tone="danger" title={t("branchClose.loadError")} description={loadError.status === 403 ? t("branchClose.noAccess") : undefined} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<GitBranch aria-hidden="true" className="size-6" />} title={t("branchClose.empty")} />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {rows.map(({ node, depth }) => (
            <li key={node.id} className="flex flex-wrap items-center gap-3 p-3" style={{ paddingInlineStart: `${12 + depth * 20}px` }}>
              {node.is_head_office ? <Building2 aria-hidden="true" className="size-4 text-fg-secondary" /> : <GitBranch aria-hidden="true" className="size-4 text-fg-secondary" />}
              <div className="min-w-0 flex-1">
                <p className="type-body-sm font-medium text-fg">{node.is_head_office ? t("branchClose.headOffice") : (node.branch_name ?? t("branchClose.branch"))}</p>
                <p className="type-caption text-fg-secondary">
                  {node.status === "closed" && node.closed_at ? t("branchClose.closedOn", { date: formatDay(node.closed_at.slice(0, 10), locale) }) : null}
                  {node.status === "reopened" && node.reopen_expected_close_date ? t("branchClose.expectedOn", { date: formatDay(node.reopen_expected_close_date, locale) }) : null}
                  {node.status !== "closed" && (node.open_children ?? 0) > 0 ? ` ${t("branchClose.openChildren", { count: node.open_children })}` : null}
                </p>
              </div>
              <Badge variant={closureTone(String(node.status))}>{t(`branchClose.status.${closureStatusKey(String(node.status))}`)}</Badge>
              {node.overdue ? <Badge variant="danger">{t("branchClose.overdue")}</Badge> : null}
              <div className="flex flex-wrap gap-2">
                {canClose && node.status !== "closed" ? (
                  <Button size="sm" variant="outline" disabled={!canCloseNode(node)} onClick={() => setClosing(node)}>
                    <Lock aria-hidden="true" className="size-4" />
                    {t("branchClose.close")}
                  </Button>
                ) : null}
                {canReopen && canReopenNode(node) ? (
                  <Button size="sm" variant="ghost" onClick={() => setReopening(node)}>
                    <LockOpen aria-hidden="true" className="size-4" />
                    {t("branchClose.reopen")}
                  </Button>
                ) : null}
                {(node.reopen_count ?? 0) > 0 ? (
                  <Button size="sm" variant="ghost" onClick={() => setAdjusting(node)}>
                    {t("branchClose.adjustments")}
                  </Button>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      {closing ? <CloseSheet node={closing} onClose={() => setClosing(null)} /> : null}
      {reopening ? <ReopenSheet node={reopening} onClose={() => setReopening(null)} /> : null}
      {adjusting ? <AdjustmentsSheet node={adjusting} onClose={() => setAdjusting(null)} /> : null}
    </section>
  );
}

function NameList({ title, names }: { title: string; names: string[] }) {
  return (
    <div className="space-y-2 rounded-input border border-warning/30 bg-warning/10 p-3">
      <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
        <TriangleAlert aria-hidden="true" className="size-4 text-warning" />
        {title}
      </p>
      {names.length > 0 ? (
        <ul className="list-disc space-y-1 ps-5 type-body-sm text-fg">
          {names.map((name) => <li key={name}>{name}</li>)}
        </ul>
      ) : null}
    </div>
  );
}

function CloseSheet({ node, onClose }: { node: ClosureNode; onClose: () => void }) {
  const { t } = useTranslation("restaurant/accounting");
  const locale = i18n.resolvedLanguage ?? "en";
  const close = useCloseBranchPeriod();
  const showError = useAccountingErrorToast();
  const [note, setNote] = useState("");
  const [override, setOverride] = useState(false);
  const [pending, setPending] = useState<{ id: string; entry_number: string; entry_date?: string }[]>([]);
  const [children, setChildren] = useState<string[] | null>(null);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("branchClose.closeTitle")}
      description={node.is_head_office ? t("branchClose.closeHeadOffice") : (node.branch_name ?? undefined)}
      submitLabel={t("branchClose.close")}
      isSubmitting={close.isPending}
      isDirty={Boolean(note)}
      size="sm"
      onSubmit={async () => {
        try {
          await close.mutateAsync({ id: node.id, note: note.trim() || undefined, override });
          toast.success(t("branchClose.closed"));
          onClose();
        } catch (error) {
          const apiError = toApiError(error);

          if (apiError.code === "PERIOD_HAS_PENDING_ENTRIES") {
            setPending(Array.isArray(apiError.data.entries) ? (apiError.data.entries as typeof pending) : []);
            return;
          }

          if (apiError.code === "PERIOD_CHILDREN_NOT_CLOSED") {
            setChildren(namesOf(apiError.data.children));
            return;
          }

          showError(error);
        }
      }}
    >
      {children ? <NameList title={t("branchClose.childrenOpen")} names={children} /> : null}
      {pending.length > 0 ? (
        <div className="space-y-2">
          <NameList title={t("periods.close.pending", { count: pending.length })} names={[]} />
          <ul className="space-y-1">
            {pending.map((entry) => (
              <li key={entry.id}>
                <Link to={`/accounting/journal-entries/${entry.id}`} className="type-body-sm text-brand-primary underline-offset-4 hover:underline">
                  <bdi dir="ltr">{entry.entry_number}</bdi>
                  {entry.entry_date ? ` · ${formatDay(entry.entry_date, locale)}` : null}
                </Link>
              </li>
            ))}
          </ul>
          <label className="flex items-center gap-2 type-body-sm text-fg">
            <Checkbox checked={override} onCheckedChange={(checked) => setOverride(checked === true)} />
            {t("branchClose.overridePending")}
          </label>
        </div>
      ) : null}
      <FormField id="bc-note" label={t("branchClose.note")}>
        <Textarea id="bc-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function ReopenSheet({ node, onClose }: { node: ClosureNode; onClose: () => void }) {
  const { t } = useTranslation("restaurant/accounting");
  const reopen = useReopenBranchPeriod();
  const maxDays = useReopenMaxDays().data ?? 14;
  const showError = useAccountingErrorToast();
  const today = todayDay();
  const [reason, setReason] = useState("");
  const [expected, setExpected] = useState("");
  const [tried, setTried] = useState(false);
  const [parents, setParents] = useState<string[] | null>(null);
  const problem = reopenProblem({ reason, expected }, today, maxDays);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("branchClose.reopenTitle")}
      description={node.is_head_office ? t("branchClose.headOffice") : (node.branch_name ?? undefined)}
      submitLabel={parents ? t("branchClose.reopenCascade") : t("branchClose.reopen")}
      isSubmitting={reopen.isPending}
      isDirty={Boolean(reason || expected)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await reopen.mutateAsync({ id: node.id, reason: reason.trim(), expected, cascade: Boolean(parents) });
          toast.success(t("branchClose.reopened"));
          onClose();
        } catch (error) {
          const apiError = toApiError(error);

          if (apiError.code === "PERIOD_PARENT_CLOSED") {
            setParents(namesOf(apiError.data.parents));
            return;
          }

          showError(error);
        }
      }}
    >
      {parents ? <NameList title={t("branchClose.parentsClosed")} names={parents} /> : null}
      <FormField id="bc-reason" label={t("branchClose.reason")} required error={tried && problem === "branchClose.errors.reason" ? t(problem) : undefined}>
        <Textarea id="bc-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
      <FormField
        id="bc-expected"
        label={t("branchClose.expected")}
        required
        description={t("branchClose.expectedHint", { count: maxDays })}
        error={tried && problem === "branchClose.errors.date" ? t(problem, { count: maxDays }) : undefined}
      >
        <Input id="bc-expected" type="date" dir="ltr" min={today} value={expected} onChange={(event) => setExpected(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function AdjustmentsSheet({ node, onClose }: { node: ClosureNode; onClose: () => void }) {
  const { t } = useTranslation("restaurant/accounting");
  const locale = i18n.resolvedLanguage ?? "en";
  const query = useClosureAdjustments(node.id);
  const windows = query.data?.windows ?? [];

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent title={t("branchClose.adjustments")} description={node.branch_name ?? undefined} closeLabel={t("common.close")} size="md">
        <SheetBody>
      {query.isLoading ? (
        <Skeleton className="h-24 w-full" />
      ) : windows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("branchClose.noAdjustments")}</p>
      ) : (
        <div className="space-y-4">
          {windows.map((window) => (
            <div key={window.window_no} className="space-y-2 rounded-input border border-border p-3">
              <p className="type-body-sm font-semibold text-fg">
                {t("branchClose.window", { from: formatDay(window.from.slice(0, 10), locale), to: window.to ? formatDay(window.to.slice(0, 10), locale) : t("branchClose.stillOpen") })}
              </p>
              <ul className="space-y-1">
                {window.entries.map((entry) => (
                  <li key={entry.id}>
                    <Link to={`/accounting/journal-entries/${entry.id}`} className="type-body-sm text-brand-primary underline-offset-4 hover:underline">
                      <bdi dir="ltr">{entry.entry_number ?? t("branchClose.entry")}</bdi>
                    </Link>
                  </li>
                ))}
              </ul>
              <p className="type-caption text-fg-secondary">
                {t("branchClose.total")}: <bdi dir="ltr">{window.total}</bdi>
              </p>
            </div>
          ))}
        </div>
      )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
