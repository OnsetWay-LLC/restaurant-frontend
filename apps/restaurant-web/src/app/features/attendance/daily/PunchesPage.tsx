import {
  Fingerprint,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  addDays,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  usePunches,
} from "@onsetway/self-service";

import {
  BranchFilter,
  DayRangeFields,
} from "../components/attendance-ui";

import {
  PunchRow,
} from "@onsetway/self-service";

/*
 * ==========================================
 * PUNCHES — /attendance/punches
 * ==========================================
 *
 * GET /attendance/check-ins (att.check_in.view,
 * v1.0 §9): every punch in the range (≤ 62
 * days), newest first — who, in / out / break,
 * when (branch time), how it was checked
 * (branch network, location + distance, or a
 * correction). Punches replaced by a
 * correction are struck through.
 */
export function PunchesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const list =
    useListUrlState([
      "branch",
      "from",
      "to",
    ]);

  const today =
    todayDay();

  const from =
    list.filters.from ??
    addDays(today, -1);

  const to =
    list.filters.to ??
    today;

  const query =
    usePunches({
      branchId:
        list.filters.branch ??
        undefined,
      from,
      to,
    });

  const rows =
    [...(query.data ?? [])].sort(
      (a, b) =>
        b.at.localeCompare(a.at),
    );

  return (
    <ListPageTemplate
      title={t("punches.title")}
      description={t(
        "punches.description",
      )}
      total={
        query.data
          ? rows.length
          : undefined
      }
      summary={
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <DayRangeFields
            from={from}
            to={to}
            onChange={(range) =>
              list.setFilters({
                from: range.from,
                to: range.to,
              })
            }
          />
          <BranchFilter
            value={list.filters.branch}
            onChange={(next) =>
              list.setFilter(
                "branch",
                next,
              )
            }
          />
        </div>
      }
      status={
        query.isPending
          ? "loading"
          : query.isError
            ? "error"
            : "ready"
      }
      error={query.error}
      onRetry={() => {
        void query.refetch();
      }}
      isFiltered={Boolean(
        list.filters.branch,
      )}
      onClearFilters={() =>
        list.setFilters({
          branch: null,
        })
      }
      isEmpty={rows.length === 0}
      empty={{
        icon: (
          <Fingerprint
            aria-hidden="true"
            className="size-6"
          />
        ),
        title: t("punches.empty.title"),
        description: t(
          "punches.empty.description",
        ),
      }}
    >
      <ul className="divide-y divide-table-divider">
        {rows.map(
          (punch) => (
            <PunchRow
              key={punch.id}
              punch={punch}
              locale={locale}
            />
          ),
        )}
      </ul>
    </ListPageTemplate>
  );
}
