import {
  useState,
} from "react";

import {
  CalendarClock,
  CheckCheck,
  FileSpreadsheet,
  Lock,
  RefreshCw,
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
  InfoBanner,
  Input,
  SegmentedControl,
  toast,
} from "@onsetway/ui";

import {
  ATT,
  countByTab,
  periodEnded,
  previousPeriod,
  SHEET_TABS,
  sheetTab,
  useGenerateSheets,
  useSheets,
  type SheetTab,
} from "@onsetway/self-service";

import {
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  BranchFilter,
} from "../components/attendance-ui";

import {
  PeriodJobSheet,
} from "../leaves/components/PeriodJobSheet";

import {
  BulkApproveDialog,
} from "./components/BulkApproveDialog";

import {
  monthName,
} from "./components/month-name";

import {
  SheetRow,
} from "./components/sheet-ui";

/*
 * ==========================================
 * MONTHLY SHEETS — /attendance/monthly-sheets
 * ==========================================
 *
 * GET /attendance/monthly-sheets?period
 * (att.monthly_sheet.view): one sheet per
 * employee for the month — days worked,
 * lateness, absence, approved overtime, leave.
 *
 * - Month (last month by default) + branch
 * - Tabs with counts: Draft · Sent back ·
 *   Waiting for HR · Approved 🔒
 * - "Generate sheets" (…generate): builds or
 *   refreshes the month's sheets (approved
 *   ones are kept)
 * - Approve all at once: drafts by the
 *   manager (…approve), then HR locks them
 *   (…hr_approve); a sheet that can't go
 *   through says why
 * - A sheet opens its page (days, what's
 *   still pending, approve one by one)
 */
export function MonthlySheetsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const today =
    todayDay();

  const perms = {
    generate: useCan(ATT.monthlySheetGenerate),
    approve: useCan(ATT.monthlySheetApprove),
    hrApprove: useCan(ATT.monthlySheetHrApprove),
  };

  const list =
    useListUrlState([
      "period",
      "branch",
      "tab",
    ]);

  const period =
    list.filters.period ?? previousPeriod(today);

  const query =
    useSheets({
      period,
      branchId: list.filters.branch ?? undefined,
    });

  const generate =
    useGenerateSheets();

  const all =
    query.data ?? [];

  const counts =
    countByTab(all);

  /*
   * Open the first tab with something in it
   * (the manager's drafts, else what waits
   * for HR…) unless one was chosen.
   */
  const chosen =
    SHEET_TABS.find((entry) => entry === list.filters.tab);

  const tab: SheetTab =
    chosen ?? SHEET_TABS.find((entry) => counts[entry] > 0) ?? "draft";

  const rows =
    all.filter((sheet) => sheetTab(sheet) === tab);

  const ended =
    periodEnded(period, today);

  const [
    generating,
    setGenerating,
  ] =
    useState(false);

  const [
    bulk,
    setBulk,
  ] =
    useState<"manager" | "hr" | null>(null);

  /*
   * The bulk button of the open tab (drafts and
   * sent-back ones → the manager; waiting → HR).
   */
  const bulkStage =
    (tab === "draft" || tab === "returned") && perms.approve
      ? "manager"
      : tab === "manager_approved" && perms.hrApprove
        ? "hr"
        : null;

  return (
    <>
      <ListPageTemplate
        title={t("list.title")}
        description={t("list.description")}
        total={query.data ? all.length : undefined}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            {bulkStage && rows.length > 0 && (
              <Button
                variant="outline"
                disabled={!ended}
                onClick={() => setBulk(bulkStage)}
              >
                {bulkStage === "hr" ? (
                  <Lock
                    aria-hidden="true"
                    className="size-4"
                  />
                ) : (
                  <CheckCheck
                    aria-hidden="true"
                    className="size-4"
                  />
                )}
                {t(bulkStage === "hr" ? "list.bulkHr" : "list.bulkManager", { count: rows.length })}
              </Button>
            )}
            {perms.generate && (
              <Button onClick={() => setGenerating(true)}>
                <RefreshCw
                  aria-hidden="true"
                  className="size-4"
                />
                {t("list.generate")}
              </Button>
            )}
          </div>
        }
        filters={
          <div className="scrollbar-none w-full overflow-x-auto lg:w-auto">
            <div className="min-w-max">
              <SegmentedControl
                aria-label={t("list.tabsLabel")}
                dir={i18n.dir()}
                size="sm"
                value={tab}
                onValueChange={(value) => list.setFilter("tab", value)}
                options={SHEET_TABS.map((entry) => ({
                  value: entry,
                  label: t(`tabs.${entry}`),
                  count: query.data ? counts[entry] : undefined,
                }))}
              />
            </div>
          </div>
        }
        summary={
          <div className="space-y-3">
            <div className="grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <FormField
                id="sheets-period"
                label={t("list.period")}
              >
                <Input
                  id="sheets-period"
                  type="month"
                  max={today.slice(0, 7)}
                  value={period}
                  onChange={(event) => list.setFilters({ period: event.target.value || null, tab: null })}
                />
              </FormField>
              <BranchFilter
                value={list.filters.branch}
                onChange={(next) => list.setFilters({ branch: next, tab: null })}
              />
            </div>
            {!ended && (
              <InfoBanner
                tone="info"
                icon={<CalendarClock />}
                title={t("list.notEnded", { month: monthName(period) })}
                description={t("list.notEndedHint")}
              />
            )}
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <FileSpreadsheet
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: all.length === 0 ? t("list.emptyMonth", { month: monthName(period) }) : t(`list.emptyTab.${tab}`),
          description: all.length === 0 && perms.generate ? t("list.emptyMonthHint") : undefined,
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map((sheet) => (
            <SheetRow
              key={sheet.id}
              sheet={sheet}
            />
          ))}
        </ul>
      </ListPageTemplate>

      {generating && (
        <PeriodJobSheet
          title={t("generate.title")}
          description={t("generate.description")}
          note={t("generate.note")}
          submitLabel={t("generate.submit")}
          onRun={async (body) => {
            const result =
              await generate.mutateAsync(body);

            toast.success(
              t("generate.done", {
                count: result.generated,
                kept: result.keptApproved,
                month: monthName(result.period.slice(0, 7)),
              }),
            );
            list.setFilters({ period: result.period.slice(0, 7), branch: body.branch_id, tab: null });
            setGenerating(false);
          }}
          onOpenChange={setGenerating}
        />
      )}

      {bulk && (
        <BulkApproveDialog
          sheets={rows}
          stage={bulk}
          onOpenChange={(open) => {
            if (!open) setBulk(null);
          }}
        />
      )}
    </>
  );
}
