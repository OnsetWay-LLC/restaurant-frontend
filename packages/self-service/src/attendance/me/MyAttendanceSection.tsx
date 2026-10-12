import {
  useState,
} from "react";

import {
  FilePenLine,
  Fingerprint,
  Plus,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  SegmentedControl,
  Skeleton,
} from "@onsetway/ui";

import {
  addDays,
  todayDay,
} from "@onsetway/app-kit";

import {
  previousPeriod,
} from "../../leaves/leave-logic";

import {
  MySheetPanel,
} from "../../monthly/components/MySheetPanel";

import {
  useMyCorrections,
  useMyPunches,
} from "../attendance.queries";

import type {
  MeToday,
  Punch,
} from "../attendance.types";

import {
  DayRangeFields,
} from "../components/attendance-ui";

import {
  CorrectionRow,
} from "../components/CorrectionRow";

import {
  PunchRow,
} from "../components/PunchRow";

import {
  useBranchZone,
} from "../../zone-context";

import {
  CorrectionRequestSheet,
} from "./CorrectionRequestSheet";

/*
 * My own requests: few — the latest 100.
 */
const PAGE_SIZE = 100;

/*
 * ==========================================
 * MY ATTENDANCE («My account» tab)
 * ==========================================
 *
 * - Punches (?view=punches): GET /attendance/
 *   me/check-ins for a range (≤ 62 days, last 7
 *   by default), voided ones struck through;
 *   "Fix" on a punch asks to replace it
 * - Corrections (?view=corrections): GET
 *   /attendance/me/correction-requests — status
 *   and the reason when rejected
 * - My monthly sheet (?view=monthly&period=):
 *   GET /attendance/me/monthly-sheets — the
 *   month as HR sees it, read-only
 * - "Ask for a correction" (a missing punch)
 */
export function MyAttendanceSection({
  today: me,
}: {
  today: MeToday;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  const setFilters = (next: Record<string, string | null>) =>
    setParams(
      (current) => {
        const copy =
          new URLSearchParams(current);

        for (const [key, value] of Object.entries(next)) {
          if (value) {
            copy.set(key, value);
          } else {
            copy.delete(key);
          }
        }

        return copy;
      },
      {
        replace: true,
      },
    );

  const view =
    params.get("view");

  const tab =
    view === "corrections" || view === "monthly"
      ? view
      : "punches";

  const today =
    todayDay();

  const period =
    /^\d{4}-\d{2}$/.test(params.get("period") ?? "")
      ? (params.get("period") as string)
      : previousPeriod(today);

  const from =
    params.get("from") ??
    addDays(today, -6);

  const to =
    params.get("to") ??
    today;

  const zone =
    useBranchZone(
      me.employee.branchId,
    );

  const punches =
    useMyPunches(
      {
        from,
        to,
      },
    );

  const corrections =
    useMyCorrections(
      {
        page: 1,
        limit: PAGE_SIZE,
      },
      tab === "corrections",
    );

  const [
    asking,
    setAsking,
  ] =
    useState<{ replacing: Punch | null } | null>(null);

  const punchRows =
    [...(punches.data ?? [])].sort(
      (a, b) =>
        b.at.localeCompare(a.at),
    );

  const correctionRows =
    corrections.data?.items ?? [];

  return (
    <section className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="w-full sm:w-[28rem]">
            <SegmentedControl
              aria-label={t(
                "me.attendance.tabs",
              )}
              dir={i18n.dir()}
              size="sm"
              value={tab}
              onValueChange={(value) =>
                setFilters({
                  view:
                    value === "punches"
                      ? null
                      : value,
                  period: null,
                })
              }
              options={[
                {
                  value: "punches",
                  label: t(
                    "me.attendance.punches",
                  ),
                },
                {
                  value: "corrections",
                  label: t(
                    "me.attendance.corrections",
                  ),
                },
                {
                  value: "monthly",
                  label: t(
                    "me.attendance.monthly",
                  ),
                },
              ]}
            />
          </div>
          <Button
            onClick={() =>
              setAsking({
                replacing: null,
              })
            }
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("me.attendance.ask")}
          </Button>
      </div>

          {tab === "monthly" ? (
            <MySheetPanel
              period={period}
              maxPeriod={today.slice(0, 7)}
              onPeriodChange={(next) =>
                setFilters({
                  period: next,
                })
              }
              onAskCorrection={() =>
                setAsking({
                  replacing: null,
                })
              }
              onOpenCorrections={() =>
                setFilters({
                  view: "corrections",
                  period: null,
                })
              }
            />
          ) : tab === "punches" ? (
            <div className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2 lg:w-1/2">
                <DayRangeFields
                  from={from}
                  to={to}
                  onChange={(range) =>
                    setFilters({
                      from: range.from,
                      to: range.to,
                    })
                  }
                />
              </div>
              <div className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
                {punches.isPending ? (
                  <Skeleton className="h-40 w-full" />
                ) : punches.isError ? (
                  <ErrorState
                    title={t("me.error")}
                    onRetry={() => {
                      void punches.refetch();
                    }}
                    retryLabel={t("schedule.retry")}
                  />
                ) : punchRows.length === 0 ? (
                  <EmptyState
                    icon={
                      <Fingerprint
                        aria-hidden="true"
                        className="size-6"
                      />
                    }
                    title={t("punches.empty.title")}
                  />
                ) : (
                  <ul className="divide-y divide-table-divider">
                    {punchRows.map(
                      (punch) => (
                        <PunchRow
                          key={punch.id}
                          punch={punch}
                          locale={locale}
                          showEmployee={false}
                          action={
                            !punch.voided ? (
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() =>
                                  setAsking({
                                    replacing: punch,
                                  })
                                }
                              >
                                {t("me.attendance.fix")}
                              </Button>
                            ) : null
                          }
                        />
                      ),
                    )}
                  </ul>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
                {corrections.isPending ? (
                  <Skeleton className="h-40 w-full" />
                ) : correctionRows.length === 0 ? (
                  <EmptyState
                    icon={
                      <FilePenLine
                        aria-hidden="true"
                        className="size-6"
                      />
                    }
                    title={t("me.attendance.noCorrections")}
                  />
                ) : (
                  <ul className="divide-y divide-table-divider">
                    {correctionRows.map(
                      (row) => (
                        <CorrectionRow
                          key={row.id}
                          row={row}
                          locale={locale}
                          showEmployee={false}
                        />
                      ),
                    )}
                  </ul>
                )}
              </div>
            </div>
          )}

      {asking && (
        <CorrectionRequestSheet
          zone={zone}
          punches={punches.data ?? []}
          replacing={asking.replacing}
          onOpenChange={(open) => {
            if (!open) {
              setAsking(null);
            }
          }}
        />
      )}
    </section>
  );
}
