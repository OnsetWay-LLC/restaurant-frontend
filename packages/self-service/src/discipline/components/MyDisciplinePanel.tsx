import {
  useState,
} from "react";

import {
  Scale,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  SegmentedControl,
  Skeleton,
} from "@onsetway/ui";

import {
  useMyDiscipline,
} from "../discipline.queries";

import type {
  DisciplineType,
} from "../discipline.types";

import {
  DisciplineCard,
} from "./discipline-ui";

const PAGE = 20;

type Filter = "all" | DisciplineType;

/*
 * ==========================================
 * MY PENALTIES & INCENTIVES («My account»)
 * ==========================================
 *
 * GET /hr/me/disciplinary-actions: what the
 * manager recorded on me, its payroll month
 * and whether HR approved it. Read only — the
 * employee doesn't act on these.
 */
export function MyDisciplinePanel() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/discipline",
    );

  const [
    filter,
    setFilter,
  ] =
    useState<Filter>("all");

  const [
    limit,
    setLimit,
  ] =
    useState(PAGE);

  const query =
    useMyDiscipline({
      type: filter === "all" ? undefined : filter,
      page: 1,
      limit,
    });

  const rows =
    query.data?.items ?? [];

  const more =
    (query.data?.total ?? 0) > rows.length;

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">
        {t("mine.description")}
      </p>

      <div className="w-full sm:w-80">
        <SegmentedControl
          aria-label={t("mine.filter")}
          dir={i18n.dir()}
          size="sm"
          value={filter}
          onValueChange={(next) => {
            setFilter(next as Filter);
            setLimit(PAGE);
          }}
          options={(["all", "incentive", "penalty"] as const).map((entry) => ({
            value: entry,
            label: t(`mine.filters.${entry}`),
          }))}
        />
      </div>

      {query.isPending ? (
        <Skeleton className="h-40 w-full rounded-[1.25rem]" />
      ) : rows.length === 0 ? (
        <p className="flex items-center justify-center gap-2 rounded-2xl bg-surface-muted px-4 py-8 text-center type-body-sm text-fg-secondary">
          <Scale
            aria-hidden="true"
            className="size-4"
          />
          {t(`mine.empty.${filter}`)}
        </p>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((row) => (
            <DisciplineCard
              key={row.id}
              row={row}
            />
          ))}
        </ul>
      )}

      {more && (
        <div className="flex justify-center">
          <Button
            variant="outline"
            isLoading={query.isFetching}
            onClick={() => setLimit((current) => current + PAGE)}
          >
            {t("mine.more")}
          </Button>
        </div>
      )}
    </div>
  );
}
