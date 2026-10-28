import {
  useState,
} from "react";

import {
  Plus,
  Scale,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  Input,
  SegmentedControl,
  Select,
} from "@onsetway/ui";

import {
  DISC,
  DISCIPLINE_STATUSES,
  DisciplineCard,
  useDisciplineList,
  type DisciplineStatus,
  type DisciplineType,
} from "@onsetway/self-service";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BranchFilter,
} from "../../attendance/components/attendance-ui";

import {
  DisciplineDetailSheet,
} from "./components/DisciplineDetailSheet";

import {
  DisciplineFormSheet,
} from "./components/DisciplineFormSheet";

import {
  useDisciplineDecisions,
} from "./components/use-discipline-decisions";

const PAGE_SIZE = 20;

const TYPES: readonly DisciplineType[] = ["penalty", "incentive"];

/*
 * ==========================================
 * PENALTIES & INCENTIVES — /hr/disciplinary-actions
 * ==========================================
 *
 * GET /hr/disciplinary-actions
 * (hr.disciplinary_action.view) — status tabs
 * (waiting first), branch, penalty/incentive
 * and the payroll month.
 *
 * - "Record" (…create): the branch manager
 *   records a warning, a deduction or a bonus
 * - Waiting → HR approves / rejects with a
 *   reason (…approve); whoever recorded it can
 *   withdraw it (…create)
 * - Lateness penalties (Settings → Lateness
 *   policy → Evaluate) land here too, marked
 *   "From lateness"
 *
 * Nobody acts on their own record.
 */
export function DisciplinaryActionsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const canCreate =
    useCan(DISC.create);

  const list =
    useListUrlState([
      "status",
      "branch",
      "type",
      "period",
    ]);

  const status: DisciplineStatus =
    DISCIPLINE_STATUSES.find((entry) => entry === list.filters.status) ?? "pending_approval";

  const type: DisciplineType | undefined =
    TYPES.find((entry) => entry === list.filters.type);

  const query =
    useDisciplineList({
      status,
      branchId: list.filters.branch ?? undefined,
      type,
      period: list.filters.period ?? undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const rows =
    query.data?.items ?? [];

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(1, Math.ceil(total / PAGE_SIZE));

  const decisions =
    useDisciplineDecisions();

  const [
    recording,
    setRecording,
  ] =
    useState(false);

  const [
    opened,
    setOpened,
  ] =
    useState<string | null>(null);

  const filtered =
    Boolean(list.filters.branch || list.filters.type || list.filters.period);

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t("list.description")}
        total={query.data ? total : undefined}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setRecording(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("list.record")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="scrollbar-none w-full overflow-x-auto lg:w-auto">
            <div className="min-w-max">
              <SegmentedControl
                aria-label={t("list.statusLabel")}
                dir={i18n.dir()}
                size="sm"
                value={status}
                onValueChange={(value) =>
                  list.setFilter("status", value === "pending_approval" ? null : value)
                }
                options={DISCIPLINE_STATUSES.map((entry) => ({
                  value: entry,
                  label: t(`statuses.${entry}`),
                  count: entry === status ? query.data?.total : undefined,
                }))}
              />
            </div>
          </div>
        }
        summary={
          <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <BranchFilter
              value={list.filters.branch}
              onChange={(next) => list.setFilter("branch", next)}
            />
            <FormField
              id="discipline-type-filter"
              label={t("list.type")}
            >
              <Select
                aria-label={t("list.type")}
                dir={i18n.dir()}
                value={type ?? "all"}
                onValueChange={(next) => list.setFilter("type", !next || next === "all" ? null : next)}
                options={[
                  { value: "all", label: t("list.allTypes") },
                  ...TYPES.map((entry) => ({ value: entry, label: t(`types.${entry}Plural`) })),
                ]}
              />
            </FormField>
            <FormField
              id="discipline-period-filter"
              label={t("list.period")}
            >
              <Input
                id="discipline-period-filter"
                type="month"
                value={list.filters.period ?? ""}
                onChange={(event) => list.setFilter("period", event.target.value || null)}
              />
            </FormField>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={filtered}
        onClearFilters={() => list.setFilters({ branch: null, type: null, period: null })}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Scale
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(`list.empty.${status}`),
          description: status === "pending_approval" && canCreate ? t("list.emptyHint") : undefined,
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <ul className="grid gap-3 p-3 lg:grid-cols-2">
          {rows.map((row) => (
            <DisciplineCard
              key={row.id}
              row={row}
              showEmployee
              onOpen={() => setOpened(row.id)}
              actions={decisions.actionsFor(row)}
            />
          ))}
        </ul>
      </ListPageTemplate>

      {recording && (
        <DisciplineFormSheet onOpenChange={setRecording} />
      )}

      {decisions.dialogs}

      {opened && (
        <DisciplineDetailSheet
          id={opened}
          onOpenChange={(open) => {
            if (!open) setOpened(null);
          }}
        />
      )}
    </>
  );
}
