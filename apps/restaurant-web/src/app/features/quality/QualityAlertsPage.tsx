import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "@onsetway/ui";

import {
  FilterBranch,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "../production/kit/kit";

import {
  useCurrentBranchId,
  useRun,
} from "../production/kit/hooks";

import {
  Q,
  QLT,
  SEVERITIES,
  qlt,
  type AlertRule,
  type QualityAlert,
} from "./qlt-common";

import {
  bySeverity,
  severityTone,
} from "./qlt-logic";

const EVENT_TYPES = [
  "temp_breach",
  "haccp_overdue",
  "waste_pending_approval",
  "waste_repeated",
  "receiving_reject_high",
  "batch_hold",
  "batch_recall",
  "complaint_critical",
  "complaint_pattern",
  "compliance_low",
  "variance_review",
  "staff_meal_pending",
  "supplier_poor",
] as const;

function AlertsTab() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canAck = useCan(QLT.alertAcknowledge);
  const current = useCurrentBranchId();
  const [filters, setFilters] = useState({ status: "open", severity: "", branch_id: current, event_type: "" });
  const query = qlt.useAreaList<QualityAlert>(["alerts", filters], `${Q}/alerts`, Object.fromEntries(Object.entries(filters).filter(([, value]) => value)));
  const send = qlt.useAreaSend();
  const run = useRun();
  const rows = bySeverity(query.data ?? []);
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["open", "acknowledged"] as const).map((value) => ({ value, label: t(`alerts.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
        />
        <FilterSelect
          label={t("common.severity")}
          value={filters.severity}
          options={SEVERITIES.map((value) => ({ value, label: t(`common.severities.${value}`) }))}
          onChange={(value) => set({ severity: value })}
        />
        <FilterSelect
          label={t("alerts.type")}
          value={filters.event_type}
          options={EVENT_TYPES.map((value) => ({ value, label: t(`alerts.types.${value}`) }))}
          onChange={(value) => set({ event_type: value })}
        />
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("alerts.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "severity",
              label: t("common.severity"),
              render: (row) => (
                <span className="inline-flex flex-wrap gap-1">
                  <Pill tone={severityTone(row.severity)}>{t(`common.severities.${row.severity}`)}</Pill>
                  {(row.escalation_level ?? 0) > 0 && <Pill tone="danger">{t("alerts.escalated")}</Pill>}
                </span>
              ),
            },
            { key: "type", label: t("alerts.type"), render: (row) => t(`alerts.types.${row.event_type}`, { defaultValue: t("alerts.types.other") }) },
            { key: "message", label: t("alerts.message"), render: (row) => <span className="flex flex-col"><span className="font-semibold text-fg">{row.title}</span><span className="type-caption text-fg-secondary">{row.message}</span></span> },
            { key: "when", label: t("common.when"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) =>
                row.status === "open" && canAck ? (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={send.isPending}
                    onClick={() => void run(() => send.mutateAsync({ path: `${Q}/alerts/${row.id}/actions/acknowledge` }), t("alerts.acknowledged"))}
                  >
                    {t("alerts.acknowledge")}
                  </Button>
                ) : row.acknowledged_by_name ? (
                  <span className="type-caption text-fg-secondary">{t("alerts.ackBy", { name: row.acknowledged_by_name })}</span>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
    </div>
  );
}

function RulesTab() {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.alertConfigure);
  const query = qlt.useAreaList<AlertRule>(["alert-rules"], `${Q}/alerts/rules`);
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<AlertRule | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("alerts.rulesHint")}</p>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("alerts.noRules")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "type", label: t("alerts.type"), render: (row) => <span className="font-semibold text-fg">{t(`alerts.types.${row.event_type}`, { defaultValue: t("alerts.types.other") })}</span> },
            { key: "on", label: t("common.status"), render: (row) => <Pill tone={row.is_enabled ? "success" : "neutral"}>{row.is_enabled ? t("common.active") : t("common.inactive")}</Pill> },
            { key: "severity", label: t("common.severity"), render: (row) => <Pill tone={severityTone(row.severity)}>{t(`common.severities.${row.severity}`)}</Pill> },
            { key: "escalate", label: t("alerts.escalateAfter"), end: true, render: (row) => row.escalate_after_minutes ?? "—" },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) =>
                canEdit ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(row)}
                  >
                    {t("common.edit")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {editing && (
        <SpecSheet
          title={t(`alerts.types.${editing.event_type}`, { defaultValue: t("alerts.types.other") })}
          initial={{ is_enabled: editing.is_enabled ? "true" : "false", severity: editing.severity, escalate_after_minutes: editing.escalate_after_minutes ? String(editing.escalate_after_minutes) : "" }}
          specs={[
            { key: "is_enabled", label: t("common.active"), kind: "switch", hint: t("alerts.disableHint") },
            { key: "severity", label: t("common.severity"), kind: "select", required: true, options: SEVERITIES.map((value) => ({ value, label: t(`common.severities.${value}`) })) },
            { key: "escalate_after_minutes", label: t("alerts.escalateAfter"), kind: "int", min: 1 },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              method: "put",
              path: `${Q}/alerts/rules/${editing.id}`,
              body: { is_enabled: values.is_enabled === "true", severity: values.severity, ...(values.escalate_after_minutes ? { escalate_after_minutes: Number(values.escalate_after_minutes) } : {}) },
            })
          }
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * QUALITY ALERTS — /quality/alerts (K4 §11)
 * ==========================================
 *
 * Critical first; acknowledging stops the
 * escalation.
 */
export function QualityAlertsPage() {
  const { t } = useTranslation("restaurant/quality");
  const canRules = useCan(QLT.alertConfigure);

  return (
    <TabbedPage
      title={t("alerts.title")}
      description={t("alerts.description")}
      label={t("alerts.title")}
      tabs={[
        { value: "alerts", label: t("alerts.list"), content: <AlertsTab /> },
        { value: "rules", label: t("alerts.rules"), hidden: !canRules, content: <RulesTab /> },
      ]}
    />
  );
}
