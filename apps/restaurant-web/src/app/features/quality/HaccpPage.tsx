import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  menuGet,
} from "../menu/menu-common";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
} from "@onsetway/ui";

import {
  qty,
} from "../production/kit/form-logic";

import {
  DateInput,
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
  POINT_KINDS,
  Q,
  QLT,
  clientId,
  qlt,
  type ControlPoint,
  type HaccpTemplate,
  type TempLog,
} from "./qlt-common";

import {
  limitsProblem,
  readingBreach,
} from "./qlt-logic";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

function useControlPoints(branchId: string) {
  return qlt.useAreaList<ControlPoint>(["control-points", branchId], `${Q}/haccp/control-points`, { branch_id: branchId || undefined });
}

/*
 * A reading for a control point. Readings never
 * change: a mistake is fixed by a new reading
 * that corrects the old one.
 */
function ReadingSheet({ branchId, corrects, onOpenChange }: { branchId: string; corrects?: TempLog; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const points = useControlPoints(branchId);
  const send = qlt.useAreaSend<TempLog>();
  const [key] = useState(clientId);
  const [values, setValues] = useState({ point: corrects?.control_point_id ?? "", reading: "" });
  const point = (points.data ?? []).find((row) => row.id === values.point);

  return (
    <SpecSheet
      title={corrects ? t("haccp.correct") : t("haccp.record")}
      description={corrects ? t("haccp.correctHint", { reading: qty(corrects.reading) }) : undefined}
      initial={{ control_point_id: corrects?.control_point_id ?? "" }}
      specs={[
        { key: "control_point_id", label: t("haccp.point"), kind: "select", required: true, options: (points.data ?? []).filter((row) => row.is_active !== false).map((row) => ({ value: row.id, label: row.name })) },
        { key: "reading", label: t("haccp.reading"), kind: "number", required: true, hint: point ? t("haccp.limits", { min: qty(point.min_temp), max: qty(point.max_temp) }) : undefined },
        { key: "notes", label: t("common.notes"), kind: "textarea" },
      ]}
      onValuesChange={(next) => setValues({ point: next.control_point_id ?? "", reading: next.reading ?? "" })}
      extra={() => (point && readingBreach(values.reading, point) ? <InfoBanner tone="danger" title={t("haccp.breachHint")} /> : null)}
      onSubmit={(next) =>
        send.mutateAsync({
          path: `${Q}/haccp/temperature-logs`,
          body: {
            control_point_id: next.control_point_id,
            reading: Number(next.reading.replace(",", ".")),
            source: "manual",
            ...(next.notes?.trim() ? { notes: next.notes.trim() } : {}),
            ...(corrects ? { corrects_log_id: corrects.id } : {}),
            client_generated_id: key,
          },
        })
      }
      onOpenChange={onOpenChange}
    />
  );
}

function LogsTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canRecord = useCan(QLT.haccpCreate);
  const points = useControlPoints(branchId);
  const run = useRun();
  const [filters, setFilters] = useState({ control_point_id: "", status: "", from: "", to: "" });
  const params = { branch_id: branchId || undefined, ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)) };
  const query = qlt.useAreaList<TempLog>(["temp-logs", params], `${Q}/haccp/temperature-logs`, { ...params, limit: 200 });
  const [recording, setRecording] = useState<{ corrects?: TempLog } | null>(null);
  const rows = query.data ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterSelect
          label={t("haccp.point")}
          value={filters.control_point_id}
          options={(points.data ?? []).map((row) => ({ value: row.id, label: row.name }))}
          onChange={(value) => set({ control_point_id: value })}
        />
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["normal", "breach"] as const).map((value) => ({ value, label: t(`haccp.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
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
        {canRecord && <Button onClick={() => setRecording({})}>{t("haccp.record")}</Button>}
        <Button
          variant="outline"
          onClick={() => {
            void run(async () => {
              const data = await menuGet<{ csv?: string }>(`${Q}/haccp/temperature-logs`, { ...params, format: "csv" });
              const url = URL.createObjectURL(new Blob([String.fromCharCode(0xfeff), data.csv ?? ""], { type: "text/csv;charset=utf-8" }));
              const link = document.createElement("a");

              link.href = url;
              link.download = "haccp-temperature-logs.csv";
              link.click();
              URL.revokeObjectURL(url);
            }, t("haccp.exported"));
          }}
        >
          {t("haccp.export")}
        </Button>
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("haccp.noLogs")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "point", label: t("haccp.point"), render: (row) => <bdi className="font-semibold text-fg">{row.control_point_name ?? (points.data ?? []).find((point) => point.id === row.control_point_id)?.name ?? "—"}</bdi> },
            { key: "reading", label: t("haccp.reading"), end: true, render: (row) => <bdi dir="ltr">{`${qty(row.reading)}°`}</bdi> },
            { key: "status", label: t("common.status"), render: (row) => <span className="inline-flex gap-1"><Pill tone={row.status === "breach" ? "danger" : "success"}>{t(`haccp.statuses.${row.status}`)}</Pill>{row.corrects_log_id && <Pill tone="info">{t("haccp.correction")}</Pill>}</span> },
            { key: "by", label: t("haccp.by"), render: (row) => <bdi>{row.recorded_by_name ?? "—"}</bdi> },
            { key: "when", label: t("common.when"), render: (row) => ((row.recorded_at ?? row.created_at) ? formatDateTime((row.recorded_at ?? row.created_at) as string, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) =>
                canRecord ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setRecording({ corrects: row })}
                  >
                    {t("haccp.correct")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {recording && (
        <ReadingSheet
          branchId={branchId}
          corrects={recording.corrects}
          onOpenChange={() => setRecording(null)}
        />
      )}
    </div>
  );
}

function PointsTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.haccpConfigure);
  const query = useControlPoints(branchId);
  const templates = qlt.useAreaList<HaccpTemplate>(["haccp-templates", branchId], `${Q}/haccp/templates`, { branch_id: branchId || undefined });
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<ControlPoint | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canEdit && branchId && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("haccp.addPoint")}
        </Button>
      )}
      {!branchId && <InfoBanner title={t("common.pickBranch")} />}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("haccp.noPoints")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "name", label: t("common.name"), render: (row) => <bdi className="font-semibold text-fg">{row.name}</bdi> },
            { key: "kind", label: t("haccp.kind"), render: (row) => t(`haccp.kinds.${row.kind}`, { defaultValue: row.kind }) },
            { key: "limits", label: t("haccp.range"), render: (row) => <bdi dir="ltr">{`${qty(row.min_temp)} … ${qty(row.max_temp)}`}</bdi> },
            { key: "interval", label: t("haccp.interval"), end: true, render: (row) => row.interval_minutes ?? "—" },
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
          title={editing === "new" ? t("haccp.addPoint") : t("common.edit")}
          initial={editing === "new" ? { kind: "fridge" } : { name: editing.name, kind: editing.kind, template_id: editing.template_id ?? "", min_temp: editing.min_temp ? String(Number(editing.min_temp)) : "", max_temp: editing.max_temp ? String(Number(editing.max_temp)) : "", interval_minutes: editing.interval_minutes ? String(editing.interval_minutes) : "" }}
          specs={[
            { key: "name", label: t("common.name"), kind: "text", required: true, maxLength: 100 },
            { key: "kind", label: t("haccp.kind"), kind: "select", required: true, options: POINT_KINDS.map((value) => ({ value, label: t(`haccp.kinds.${value}`) })) },
            { key: "template_id", label: t("haccp.template"), kind: "select", options: (templates.data ?? []).map((row) => ({ value: row.id, label: row.name })) },
            { key: "min_temp", label: t("haccp.min"), kind: "number" },
            { key: "max_temp", label: t("haccp.max"), kind: "number" },
            { key: "interval_minutes", label: t("haccp.interval"), kind: "int", min: 5, max: 10080 },
          ]}
          validate={(values) => {
            const problem = limitsProblem(values.min_temp ?? "", values.max_temp ?? "");

            return problem ? t(`haccp.limitErrors.${problem}`) : null;
          }}
          onSubmit={(values) => {
            const num = (text?: string) => (text?.trim() ? Number(text.replace(",", ".")) : null);
            const body = {
              branch_id: editing === "new" ? branchId : editing.branch_id,
              code: editing === "new" ? `CP_${createIdempotencyKey().slice(0, 8).toUpperCase()}` : editing.code,
              name: values.name.trim(),
              kind: values.kind,
              template_id: values.template_id || null,
              min_temp: num(values.min_temp),
              max_temp: num(values.max_temp),
              interval_minutes: values.interval_minutes ? Number(values.interval_minutes) : null,
            };

            return editing === "new" ? send.mutateAsync({ path: `${Q}/haccp/control-points`, body }) : send.mutateAsync({ method: "put", path: `${Q}/haccp/control-points/${editing.id}`, body });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function TemplatesTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.haccpConfigure);
  const query = qlt.useAreaList<HaccpTemplate>(["haccp-templates", branchId], `${Q}/haccp/templates`, { branch_id: branchId || undefined });
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<HaccpTemplate | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canEdit && branchId && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("haccp.addTemplate")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("haccp.noTemplates")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "name", label: t("common.name"), render: (row) => <bdi className="font-semibold text-fg">{row.name}</bdi> },
            { key: "interval", label: t("haccp.interval"), end: true, render: (row) => row.interval_minutes },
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
          title={editing === "new" ? t("haccp.addTemplate") : t("common.edit")}
          initial={editing === "new" ? { interval_minutes: "240" } : { name: editing.name, interval_minutes: String(editing.interval_minutes) }}
          specs={[
            { key: "name", label: t("common.name"), kind: "text", required: true, maxLength: 100 },
            { key: "interval_minutes", label: t("haccp.interval"), kind: "int", required: true, min: 5, max: 10080 },
          ]}
          onSubmit={(values) => {
            const body = { branch_id: editing === "new" ? branchId : editing.branch_id, name: values.name.trim(), interval_minutes: Number(values.interval_minutes) };

            return editing === "new" ? send.mutateAsync({ path: `${Q}/haccp/templates`, body }) : send.mutateAsync({ method: "put", path: `${Q}/haccp/templates/${editing.id}`, body });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * HACCP — /quality/haccp (K4 §3)
 * ==========================================
 */
export function HaccpPage() {
  const { t } = useTranslation("restaurant/quality");
  const current = useCurrentBranchId();
  const [branchId, setBranchId] = useState(current);
  const canConfigure = useCan(QLT.haccpConfigure);

  return (
    <TabbedPage
      title={t("haccp.title")}
      description={t("haccp.description")}
      label={t("haccp.title")}
      actions={
        <FilterBranch
          value={branchId}
          onChange={setBranchId}
        />
      }
      tabs={[
        { value: "logs", label: t("haccp.logs"), content: <LogsTab branchId={branchId} /> },
        { value: "points", label: t("haccp.points"), content: <PointsTab branchId={branchId} /> },
        { value: "templates", label: t("haccp.templates"), hidden: !canConfigure, content: <TemplatesTab branchId={branchId} /> },
      ]}
    />
  );
}
