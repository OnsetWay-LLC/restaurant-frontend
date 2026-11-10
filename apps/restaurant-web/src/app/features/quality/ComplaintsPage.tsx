import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  PageHeader,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  pickName,
} from "../menu/menu-common";

import {
  useItems,
} from "../menu/items/items";

import {
  DateInput,
  FilterBranch,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
} from "../production/kit/kit";

import {
  useCurrentBranchId,
  useRun,
} from "../production/kit/hooks";

import {
  COMPLAINT_CATEGORIES,
  Q,
  QLT,
  SEVERITIES,
  qlt,
  type Complaint,
} from "./qlt-common";

import {
  closeNoteRequired,
  complaintActions,
  severityTone,
} from "./qlt-logic";

interface TraceSource {
  batch?: { batch_no?: string | null; expiry_date?: string | null; item_name?: string | null; supplier_name?: string | null };
  depth?: number;
}

function TraceSheet({ complaint, onOpenChange }: { complaint: Complaint; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const query = qlt.useAreaQuery<{ sources?: TraceSource[] }>(["complaint-trace", complaint.id], `${Q}/complaints/${complaint.id}/trace`);
  const rows = query.data?.sources ?? [];

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("complaints.trace")}
      description={t("complaints.traceHint")}
      submitLabel={t("common.close")}
      isSubmitting={false}
      isDirty={false}
      size="lg"
      onSubmit={async () => onOpenChange()}
    >
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("complaints.noTrace")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row, index) => `${row.batch?.batch_no ?? ""}-${index}`}
          columns={[
            { key: "item", label: t("common.item"), render: (row) => <bdi>{row.batch?.item_name ?? "—"}</bdi> },
            { key: "batch", label: t("common.batch"), render: (row) => <bdi dir="ltr">{row.batch?.batch_no ?? "—"}</bdi> },
            { key: "expiry", label: t("complaints.expiry"), render: (row) => (row.batch?.expiry_date ? formatDate(row.batch.expiry_date, language) : "—") },
            { key: "supplier", label: t("complaints.supplier"), render: (row) => <bdi>{row.batch?.supplier_name ?? "—"}</bdi> },
          ]}
        />
      </QueryBlock>
    </FormSheet>
  );
}

/*
 * ==========================================
 * COMPLAINTS & RETURNS — /quality/complaints (K4 §7)
 * ==========================================
 *
 * A critical complaint alerts at once and is
 * closed only with the corrective action
 * written; a compensation adds a
 * complimentary dish linked to it.
 */
export function ComplaintsPage() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(QLT.complaintCreate);
  const canResolve = useCan(QLT.complaintResolve);
  const current = useCurrentBranchId();
  const items = useItems({ limit: 200 });
  const [filters, setFilters] = useState({ branch_id: current, status: "", severity: "", from: "", to: "" });
  const query = qlt.useAreaList<Complaint>(["complaints", filters], `${Q}/complaints`, Object.fromEntries(Object.entries(filters).filter(([, value]) => value)));
  const send = qlt.useAreaSend();
  const run = useRun();
  const [making, setMaking] = useState(false);
  const [closing, setClosing] = useState<Complaint | null>(null);
  const [tracing, setTracing] = useState<Complaint | null>(null);
  const rows = query.data ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("complaints.title")}
        description={t("complaints.description")}
        actions={canCreate ? <Button onClick={() => setMaking(true)}>{t("complaints.new")}</Button> : undefined}
      />
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["open", "investigating", "closed"] as const).map((value) => ({ value, label: t(`complaints.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
        />
        <FilterSelect
          label={t("common.severity")}
          value={filters.severity}
          options={SEVERITIES.map((value) => ({ value, label: t(`common.severities.${value}`) }))}
          onChange={(value) => set({ severity: value })}
        />
        <DateInput
          label={t("common.from")}
          value={filters.from}
          onChange={(value) => set({ from: value })}
        />
        <DateInput
          label={t("common.to")}
          value={filters.to}
          onChange={(value) => set({ to: value })}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("complaints.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "category", label: t("complaints.category"), render: (row) => <span className="flex flex-col"><span className="font-semibold text-fg">{t(`complaints.categories.${row.category}`, { defaultValue: row.category })}</span><span className="type-caption text-fg-secondary">{t(`complaints.kinds.${row.kind ?? "complaint"}`)}</span></span> },
            { key: "severity", label: t("common.severity"), render: (row) => <Pill tone={severityTone(row.severity)}>{t(`common.severities.${row.severity}`)}</Pill> },
            { key: "item", label: t("complaints.menuItem"), render: (row) => <bdi>{row.menu_item_name ?? "—"}</bdi> },
            { key: "desc", label: t("complaints.descriptionLabel"), render: (row) => <span className="line-clamp-2">{row.description}</span> },
            { key: "status", label: t("common.status"), render: (row) => t(`complaints.statuses.${row.status}`, { defaultValue: row.status }) },
            { key: "when", label: t("common.when"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) => (
                <span className="flex flex-wrap gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setTracing(row)}
                  >
                    {t("complaints.trace")}
                  </Button>
                  {complaintActions(row.status, canResolve).map((action) => (
                    <Button
                      key={action}
                      size="sm"
                      variant="outline"
                      disabled={send.isPending}
                      onClick={() => {
                        if (action === "investigate") void run(() => send.mutateAsync({ path: `${Q}/complaints/${row.id}/actions/investigate` }));
                        else setClosing(row);
                      }}
                    >
                      {t(`complaints.actions.${action}`)}
                    </Button>
                  ))}
                </span>
              ),
            },
          ]}
        />
      </QueryBlock>

      {making && (
        <SpecSheet
          title={t("complaints.new")}
          size="lg"
          initial={{ branch_id: current, kind: "complaint", severity: "warning" }}
          specs={[
            { key: "branch_id", label: t("common.branch"), kind: "branch", required: true },
            { key: "kind", label: t("complaints.kind"), kind: "select", required: true, options: (["complaint", "return"] as const).map((value) => ({ value, label: t(`complaints.kinds.${value}`) })) },
            { key: "category", label: t("complaints.category"), kind: "select", required: true, options: COMPLAINT_CATEGORIES.map((value) => ({ value, label: t(`complaints.categories.${value}`) })) },
            { key: "severity", label: t("common.severity"), kind: "select", required: true, options: SEVERITIES.map((value) => ({ value, label: t(`common.severities.${value}`) })) },
            { key: "menu_item_id", label: t("complaints.menuItem"), kind: "select", options: (items.data?.items ?? []).map((item) => ({ value: item.id, label: pickName(item, language) })) },
            { key: "description", label: t("complaints.descriptionLabel"), kind: "textarea", required: true, minLength: 3 },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${Q}/complaints`,
              body: { branch_id: values.branch_id, kind: values.kind, category: values.category, severity: values.severity, ...(values.menu_item_id ? { menu_item_id: values.menu_item_id } : {}), description: values.description.trim() },
            })
          }
          onOpenChange={() => setMaking(false)}
        />
      )}
      {closing && (
        <SpecSheet
          title={t("complaints.actions.close")}
          description={closeNoteRequired(closing.severity) ? t("complaints.criticalHint") : undefined}
          size="lg"
          initial={{ compensate: "false" }}
          specs={[
            { key: "resolution_note", label: t("complaints.resolution"), kind: "textarea", required: closeNoteRequired(closing.severity) },
            { key: "compensate", label: t("complaints.compensate"), kind: "switch", hint: t("complaints.compensateHint") },
            { key: "warehouse_id", label: t("common.warehouse"), kind: "warehouse", required: true, when: (values) => values.compensate === "true" },
            { key: "item_id", label: t("common.item"), kind: "item", required: true, when: (values) => values.compensate === "true" },
            { key: "qty", label: t("common.qty"), kind: "number", required: true, min: 0.0001, when: (values) => values.compensate === "true" },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${Q}/complaints/${closing.id}/actions/close`,
              body: {
                ...(values.resolution_note?.trim() ? { resolution_note: values.resolution_note.trim() } : {}),
                ...(values.compensate === "true" ? { compensation: { warehouse_id: values.warehouse_id, item_id: values.item_id, qty: Number(values.qty.replace(",", ".")) } } : {}),
              },
            })
          }
          onOpenChange={() => setClosing(null)}
        />
      )}
      {tracing && (
        <TraceSheet
          complaint={tracing}
          onOpenChange={() => setTracing(null)}
        />
      )}
    </section>
  );
}
