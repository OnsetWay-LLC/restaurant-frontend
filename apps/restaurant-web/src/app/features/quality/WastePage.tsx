import {
  useState,
} from "react";

import {
  useSearchParams,
} from "react-router-dom";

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
  SectionCard,
  toast,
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
  useBranchName,
  useCurrentBranchId,
  useRun,
} from "../production/kit/hooks";

import {
  Q,
  QLT,
  STAGES,
  clientId,
  qlt,
  wasteReasonName,
  type WasteLog,
  type WasteReason,
} from "./qlt-common";

import {
  approvalActions,
  approvalTone,
  drilldownFilters,
} from "./qlt-logic";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

function useWasteReasons(activeOnly = true) {
  return qlt.useAreaList<WasteReason>(["waste-reasons", activeOnly], `${Q}/waste-reasons`, { active_only: activeOnly || undefined });
}

function LogsTab() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canCreate = useCan(QLT.wasteCreate);
  const perms = { approve: useCan(QLT.wasteApprove), void: useCan(QLT.wasteVoid) };
  const current = useCurrentBranchId();
  const branchName = useBranchName();
  const reasons = useWasteReasons();
  const [params] = useSearchParams();
  const [filters, setFilters] = useState(() => {
    const linked = drilldownFilters(params);

    return { branch_id: linked.branch_id ?? current, status: "", stage: "", reason_code: "", from: linked.from ?? "", to: linked.to ?? "" };
  });
  const query = qlt.useAreaQuery<{ items?: WasteLog[]; total?: number; total_value?: string; by_reason?: { reason_code: string; value?: string; qty?: string }[] }>(["waste", filters], `${Q}/waste-logs`, {
    ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
    limit: 100,
  });
  const send = qlt.useAreaSend();
  const run = useRun();
  const [making, setMaking] = useState(false);
  const [acting, setActing] = useState<{ row: WasteLog; action: "reject" | "void" } | null>(null);
  const rows = query.data?.items ?? [];
  const reasonOf = (code: string) => wasteReasonName((reasons.data ?? []).find((row) => row.code === code), language);
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <FilterSelect
          label={t("common.status")}
          value={filters.status}
          options={(["pending_approval", "approved", "rejected", "voided"] as const).map((value) => ({ value, label: t(`common.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
        />
        <FilterSelect
          label={t("waste.stage")}
          value={filters.stage}
          options={STAGES.map((value) => ({ value, label: t(`waste.stages.${value}`) }))}
          onChange={(value) => set({ stage: value })}
        />
        <FilterSelect
          label={t("waste.reason")}
          value={filters.reason_code}
          options={(reasons.data ?? []).map((row) => ({ value: row.code, label: wasteReasonName(row, language) }))}
          onChange={(value) => set({ reason_code: value })}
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
        {canCreate && <Button onClick={() => setMaking(true)}>{t("waste.new")}</Button>}
      </FilterRow>
      {query.data?.total_value && <p className="type-body-sm text-fg">{t("waste.totalValue", { value: qty(query.data.total_value) })}</p>}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("waste.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "item", label: t("common.item"), render: (row) => <span className="flex flex-col"><bdi className="font-semibold text-fg">{row.item_name ?? "—"}</bdi>{row.batch_no && <bdi dir="ltr" className="type-caption text-fg-secondary">{row.batch_no}</bdi>}</span> },
            { key: "branch", label: t("common.branch"), render: (row) => <bdi>{row.branch_name ?? branchName(row.branch_id)}</bdi> },
            { key: "stage", label: t("waste.stage"), render: (row) => t(`waste.stages.${row.stage}`, { defaultValue: row.stage }) },
            { key: "reason", label: t("waste.reason"), render: (row) => row.reason_name ?? reasonOf(row.reason_code) },
            { key: "qty", label: t("common.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.qty)}</bdi> },
            { key: "value", label: t("common.value"), end: true, render: (row) => <bdi dir="ltr">{qty(row.cost_value)}</bdi> },
            {
              key: "status",
              label: t("common.status"),
              render: (row) => (
                <span className="inline-flex flex-wrap gap-1">
                  <Pill tone={approvalTone(row.status)}>{t(`common.statuses.${row.status}`, { defaultValue: row.status })}</Pill>
                  {row.self_approved && <Pill tone="warning">{t("common.selfApproved")}</Pill>}
                </span>
              ),
            },
            { key: "when", label: t("common.when"), render: (row) => (row.created_at ? formatDateTime(row.created_at, language) : "—") },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) => (
                <span className="flex gap-1">
                  {approvalActions(row.status, perms).map((action) => (
                    <Button
                      key={action}
                      size="sm"
                      variant={action === "approve" ? "outline" : "ghost"}
                      disabled={send.isPending}
                      onClick={() => {
                        if (action === "approve") void run(() => send.mutateAsync({ path: `${Q}/waste-logs/${row.id}/actions/approve` }));
                        else setActing({ row, action });
                      }}
                    >
                      {t(`common.actionNames.${action}`)}
                    </Button>
                  ))}
                </span>
              ),
            },
          ]}
        />
      </QueryBlock>
      {query.data?.by_reason?.length ? (
        <SectionCard title={t("waste.byReason")}>
          <RowsTable
            rows={query.data.by_reason}
            rowKey={(row) => row.reason_code}
            columns={[
              { key: "reason", label: t("waste.reason"), render: (row) => reasonOf(row.reason_code) },
              { key: "qty", label: t("common.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.qty)}</bdi> },
              { key: "value", label: t("common.value"), end: true, render: (row) => <bdi dir="ltr">{qty(row.value)}</bdi> },
            ]}
          />
        </SectionCard>
      ) : null}

      {making && <NewWasteSheet onOpenChange={() => setMaking(false)} />}
      {acting && (
        <SpecSheet
          title={t(`common.actionNames.${acting.action}`)}
          destructive
          submitLabel={t(`common.actionNames.${acting.action}`)}
          specs={[{ key: "reason", label: t("common.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${Q}/waste-logs/${acting.row.id}/actions/${acting.action}`, body: { reason: values.reason.trim() } })}
          onOpenChange={() => setActing(null)}
        />
      )}
    </div>
  );
}

/*
 * Record waste from a batch; the value is the
 * batch cost × qty, worked out by the server.
 * Above the branch threshold it waits for
 * approval before the stock goes out.
 */
export function NewWasteSheet({ preset, onOpenChange }: { preset?: Record<string, string>; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const current = useCurrentBranchId();
  const reasons = useWasteReasons();
  const send = qlt.useAreaSend<WasteLog>();
  const [key] = useState(clientId);
  const [stage, setStage] = useState(preset?.stage ?? "");

  return (
    <SpecSheet
      title={t("waste.new")}
      description={t("waste.newHint")}
      size="lg"
      initial={{ branch_id: current, ...preset }}
      specs={[
        { key: "branch_id", label: t("common.branch"), kind: "branch", required: true },
        { key: "warehouse_id", label: t("common.warehouse"), kind: "warehouse", required: true },
        { key: "batch_id", label: t("common.batch"), kind: "batch", required: true },
        { key: "stage", label: t("waste.stage"), kind: "select", required: true, options: STAGES.map((value) => ({ value, label: t(`waste.stages.${value}`) })) },
        {
          key: "reason_code",
          label: t("waste.reason"),
          kind: "select",
          required: true,
          options: (reasons.data ?? []).filter((row) => !stage || !row.stages.length || row.stages.includes(stage)).map((row) => ({ value: row.code, label: wasteReasonName(row, language) })),
        },
        { key: "qty", label: t("common.qtyBase"), kind: "number", required: true, min: 0.0001, hint: t("waste.qtyHint") },
        { key: "notes", label: t("common.notes"), kind: "textarea" },
      ]}
      onValuesChange={(values) => setStage(values.stage ?? "")}
      onSubmit={async (values) => {
        const log = await send.mutateAsync({
          path: `${Q}/waste-logs`,
          body: {
            branch_id: values.branch_id,
            warehouse_id: values.warehouse_id,
            batch_id: values.batch_id,
            stage: values.stage,
            reason_code: values.reason_code,
            qty: Number(values.qty.replace(",", ".")),
            ...(values.production_order_id ? { production_order_id: values.production_order_id, production_ref_type: "prd_order" } : {}),
            ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
            client_generated_id: key,
          },
        });

        if (log?.status === "pending_approval") toast.info(t("waste.pending"));
      }}
      onOpenChange={onOpenChange}
    />
  );
}

function ReasonsTab() {
  const { t } = useTranslation("restaurant/quality");
  const language = i18n.resolvedLanguage ?? "en";
  const canEdit = useCan(QLT.wasteReasonConfigure);
  const query = useWasteReasons(false);
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<WasteReason | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canEdit && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("waste.addReason")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("waste.noReasons")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "name", label: t("common.name"), render: (row) => <bdi className="font-semibold text-fg">{wasteReasonName(row, language)}</bdi> },
            { key: "stages", label: t("waste.stages.title"), render: (row) => row.stages.map((stage) => t(`waste.stages.${stage}`, { defaultValue: stage })).join("، ") || "—" },
            { key: "active", label: t("common.status"), render: (row) => <Pill tone={row.is_active ? "success" : "neutral"}>{row.is_active ? t("common.active") : t("common.inactive")}</Pill> },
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
          title={editing === "new" ? t("waste.addReason") : t("common.edit")}
          initial={
            editing === "new"
              ? { is_active: "true" }
              : { name_ar: editing.name_ar ?? "", name_en: editing.name_en ?? "", is_active: editing.is_active ? "true" : "false", sort_order: String(editing.sort_order ?? ""), ...Object.fromEntries(STAGES.map((stage) => [`stage_${stage}`, editing.stages.includes(stage) ? "true" : "false"])) }
          }
          specs={[
            { key: "name_ar", label: t("common.nameAr"), kind: "text", required: true, maxLength: 100 },
            { key: "name_en", label: t("common.nameEn"), kind: "text", required: true, maxLength: 100 },
            ...STAGES.map((stage) => ({ key: `stage_${stage}`, label: t(`waste.stages.${stage}`), kind: "switch" as const })),
            { key: "sort_order", label: t("common.sortOrder"), kind: "int", min: 0 },
            { key: "is_active", label: t("common.active"), kind: "switch" },
          ]}
          onSubmit={(values) => {
            const body = {
              name_ar: values.name_ar.trim(),
              name_en: values.name_en.trim(),
              stages: STAGES.filter((stage) => values[`stage_${stage}`] === "true"),
              is_active: values.is_active === "true",
              ...(values.sort_order ? { sort_order: Number(values.sort_order) } : {}),
            };

            return editing === "new"
              ? send.mutateAsync({ path: `${Q}/waste-reasons`, body: { ...body, code: `R_${createIdempotencyKey().slice(0, 8).toUpperCase()}` } })
              : send.mutateAsync({ method: "put", path: `${Q}/waste-reasons/${editing.id}`, body });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function PolicyTab() {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.wastePolicyConfigure);
  const branchName = useBranchName();
  const query = qlt.useAreaList<{ branch_id: string | null; approval_threshold: string | null }>(["waste-policy"], `${Q}/waste-policy`);
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<{ branch_id: string | null; approval_threshold: string | null } | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("waste.policyHint")}</p>
      {canEdit && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("waste.addPolicy")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("waste.noPolicy")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.branch_id ?? "default"}
          columns={[
            { key: "scope", label: t("common.branch"), render: (row) => (row.branch_id ? <bdi>{branchName(row.branch_id)}</bdi> : <span className="font-semibold">{t("common.allBranches")}</span>) },
            { key: "threshold", label: t("waste.threshold"), end: true, render: (row) => <bdi dir="ltr">{qty(row.approval_threshold)}</bdi> },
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
          title={t("waste.threshold")}
          initial={editing === "new" ? {} : { branch_id: editing.branch_id ?? "", approval_threshold: editing.approval_threshold ? String(Number(editing.approval_threshold)) : "" }}
          specs={[
            { key: "branch_id", label: t("common.branch"), kind: "branch", hint: t("waste.policyBranchHint") },
            { key: "approval_threshold", label: t("waste.threshold"), kind: "number", required: true, min: 0 },
          ]}
          onSubmit={(values) => send.mutateAsync({ method: "put", path: `${Q}/waste-policy`, body: { ...(values.branch_id ? { branch_id: values.branch_id } : {}), approval_threshold: Number(values.approval_threshold.replace(",", ".")) } })}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * WASTE — /quality/waste (K4 §2)
 * ==========================================
 */
export function WastePage() {
  const { t } = useTranslation("restaurant/quality");
  const canReasons = useCan(QLT.wasteReasonView);
  const canPolicy = useCan(QLT.wastePolicyView);

  return (
    <TabbedPage
      title={t("waste.title")}
      description={t("waste.description")}
      label={t("waste.title")}
      tabs={[
        { value: "logs", label: t("waste.logs"), content: <LogsTab /> },
        { value: "reasons", label: t("waste.reasons"), hidden: !canReasons, content: <ReasonsTab /> },
        { value: "policy", label: t("waste.policy"), hidden: !canPolicy, content: <PolicyTab /> },
      ]}
    />
  );
}
