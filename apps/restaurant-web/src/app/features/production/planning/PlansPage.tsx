import {
  useState,
} from "react";

import {
  CalendarRange,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  PageHeader,
  toast,
} from "@onsetway/ui";

import {
  todayIso,
} from "../kit/form-logic";

import {
  DateInput,
  FilterBranch,
  FilterRow,
  FilterSelect,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
} from "../kit/kit";

import {
  useBranchName,
  useCurrentBranchId,
} from "../kit/hooks";

import {
  PLANS,
  PPL,
  ppl,
  type PlanDetail,
  type PlanRow,
} from "./ppl-common";

import {
  planTone,
  type PlanStatus,
} from "./ppl-logic";

const STATUSES: PlanStatus[] = ["draft", "approved", "frozen", "closed", "cancelled"];

/*
 * ==========================================
 * PRODUCTION PLANS — /production/plans (K3 §3)
 * ==========================================
 *
 * Daily or weekly plans per branch; "suggest"
 * fills lines from the last 28 days of
 * production.
 */
export function PlansPage() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const canCreate = useCan(PPL.planCreate);
  const branchName = useBranchName();
  const current = useCurrentBranchId();
  const [filters, setFilters] = useState({ branch_id: current, status: "", from: "", to: "" });
  const [making, setMaking] = useState(false);
  const query = ppl.useAreaList<PlanRow>(["plans", filters], PLANS, { branch_id: filters.branch_id || undefined, status: filters.status || undefined, from: filters.from || undefined, to: filters.to || undefined });
  const send = ppl.useAreaSend<PlanDetail>();
  const rows = query.data ?? [];
  const set = (patch: Partial<typeof filters>) => setFilters((before) => ({ ...before, ...patch }));

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("plans.title")}
        description={t("plans.description")}
        actions={
          canCreate ? (
            <Button onClick={() => setMaking(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("plans.new")}
            </Button>
          ) : undefined
        }
      />
      <FilterRow>
        <FilterBranch
          value={filters.branch_id}
          onChange={(value) => set({ branch_id: value })}
        />
        <FilterSelect
          label={t("orders.status")}
          value={filters.status}
          options={STATUSES.map((value) => ({ value, label: t(`plans.statuses.${value}`) }))}
          onChange={(value) => set({ status: value })}
        />
        <DateInput
          label={t("kit.from")}
          value={filters.from}
          onChange={(value) => set({ from: value })}
        />
        <DateInput
          label={t("kit.to")}
          value={filters.to}
          onChange={(value) => set({ to: value })}
        />
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={
          <span className="inline-flex items-center gap-2">
            <CalendarRange
              aria-hidden="true"
              className="size-5"
            />
            {t("plans.empty")}
          </span>
        }
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            {
              key: "period",
              label: t("plans.period"),
              render: (row) => (
                <Link
                  to={`/production/plans/${row.id}`}
                  className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
                >
                  {formatDate(row.period_start, language)}
                </Link>
              ),
            },
            { key: "type", label: t("plans.type"), render: (row) => t(`plans.types.${row.plan_type}`) },
            { key: "branch", label: t("kit.branch"), render: (row) => <bdi>{row.branch_name ?? branchName(row.branch_id)}</bdi> },
            { key: "status", label: t("orders.status"), render: (row) => <Pill tone={planTone(row.status)}>{t(`plans.statuses.${row.status}`)}</Pill> },
            { key: "revision", label: t("plans.revision"), render: (row) => (row.parent_plan_id ? t("plans.isRevision") : "—") },
          ]}
        />
      </QueryBlock>

      {making && (
        <SpecSheet
          title={t("plans.new")}
          description={t("plans.newHint")}
          initial={{ branch_id: current, plan_type: "daily", period_start: todayIso(), auto_suggest: "true" }}
          specs={[
            { key: "branch_id", label: t("kit.branch"), kind: "branch", required: true },
            { key: "plan_type", label: t("plans.type"), kind: "select", required: true, options: (["daily", "weekly"] as const).map((value) => ({ value, label: t(`plans.types.${value}`) })) },
            { key: "period_start", label: t("plans.periodStart"), kind: "date", required: true },
            { key: "auto_suggest", label: t("plans.autoSuggest"), kind: "switch", hint: t("plans.autoSuggestHint") },
            { key: "notes", label: t("orders.notes"), kind: "textarea" },
          ]}
          onSubmit={async (values) => {
            try {
              const plan = await send.mutateAsync({
                path: PLANS,
                body: { branch_id: values.branch_id, plan_type: values.plan_type, period_start: values.period_start, auto_suggest: values.auto_suggest === "true", ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}) },
              });

              if (plan?.id) navigate(`/production/plans/${plan.id}`);
            } catch (error) {
              const api = toApiError(error);
              const existing = (api.data as { existing_plan_id?: string } | undefined)?.existing_plan_id;

              if (api.code === "PLAN_ALREADY_EXISTS" && existing) {
                toast.info(t("plans.exists"));
                navigate(`/production/plans/${existing}`);

                return;
              }

              throw error;
            }
          }}
          onOpenChange={() => setMaking(false)}
        />
      )}
    </section>
  );
}
