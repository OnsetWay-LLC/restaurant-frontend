import {
  useMemo,
  useState,
} from "react";

import {
  Info,
  ListChecks,
  Plus,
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
  Switch,
} from "@onsetway/ui";

import {
  formatScore,
  nextSortOrder,
  PERF,
  sortCriteria,
  useReviewCriteria,
  weightShares,
  type ReviewCriterion,
} from "@onsetway/self-service";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  CriterionSheet,
} from "./components/CriterionSheet";

/*
 * Soft colours for the "how the score is
 * made" bar, one per criterion (in order).
 */
const SHARE_COLOURS = [
  "bg-brand-primary",
  "bg-info",
  "bg-success",
  "bg-warning",
  "bg-brand-secondary",
  "bg-danger",
];

/*
 * ==========================================
 * REVIEW CRITERIA — /settings/review-criteria
 * ==========================================
 *
 * GET /hr/review-criteria?include_inactive
 * (the screen: hr.performance.configure).
 * What every review scores 1–5: name,
 * description, weight (its share of the
 * overall score, shown as a percent and a
 * bar) and order on the form. Add / edit /
 * stop–start in a side panel. Changing a
 * criterion never changes reviews already
 * written.
 */
export function ReviewCriteriaPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/performance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canConfigure =
    useCan(PERF.configure);

  const list =
    useListUrlState([
      "inactive",
    ]);

  const includeInactive =
    list.filters.inactive === "1";

  const query =
    useReviewCriteria(includeInactive);

  const [
    editing,
    setEditing,
  ] =
    useState<ReviewCriterion | "new" | null>(null);

  const rows =
    useMemo(
      () => sortCriteria(query.data ?? [], locale),
      [query.data, locale],
    );

  const shares =
    useMemo(
      () => weightShares(rows),
      [rows],
    );

  const active =
    rows.filter((row) => row.active);

  return (
    <>
      <ListPageTemplate
        title={t("criteria.title")}
        description={t("criteria.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setEditing("new")}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("criteria.add")}
            </Button>
          ) : undefined
        }
        summary={
          <div className="space-y-4">
            {active.length > 0 && (
              <section
                aria-labelledby="criteria-mix"
                className="space-y-2 rounded-card border border-border bg-surface p-4"
              >
                <h2
                  id="criteria-mix"
                  className="type-body-sm font-semibold text-fg"
                >
                  {t("criteria.mixTitle")}
                </h2>
                <div
                  aria-hidden="true"
                  className="flex h-3 w-full overflow-hidden rounded-full bg-surface-muted"
                >
                  {active.map((row, index) => (
                    <span
                      key={row.id}
                      className={`${SHARE_COLOURS[index % SHARE_COLOURS.length]} h-full`}
                      style={{ width: `${shares.get(row.id) ?? 0}%` }}
                    />
                  ))}
                </div>
                <ul className="flex flex-wrap gap-x-4 gap-y-1">
                  {active.map((row, index) => (
                    <li
                      key={row.id}
                      className="inline-flex items-center gap-1.5 type-caption text-fg-secondary"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-2.5 rounded-full ${SHARE_COLOURS[index % SHARE_COLOURS.length]}`}
                      />
                      {t("criteria.mixItem", { name: row.name, share: shares.get(row.id) ?? 0 })}
                    </li>
                  ))}
                </ul>
              </section>
            )}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <label className="flex min-h-10 w-full items-center justify-between gap-3 rounded-input border border-border px-3 sm:w-80">
                <span className="type-body-sm text-fg">{t("criteria.showInactive")}</span>
                <Switch
                  checked={includeInactive}
                  onCheckedChange={(checked) => list.setFilter("inactive", checked ? "1" : null)}
                  aria-label={t("criteria.showInactive")}
                />
              </label>
              <p className="flex items-start gap-1.5 type-caption text-fg-muted sm:max-w-md">
                <Info
                  aria-hidden="true"
                  className="mt-0.5 size-3.5 shrink-0"
                />
                {t("criteria.pastNote")}
              </p>
            </div>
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
            <ListChecks
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("criteria.empty"),
          description: canConfigure ? t("criteria.emptyHint") : undefined,
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map((row) => (
            <li
              key={row.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${row.active ? "" : "opacity-60"}`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                  {row.name}
                  {!row.active && (
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 type-caption font-medium text-fg-secondary">
                      {t("criteria.inactive")}
                    </span>
                  )}
                </p>
                {row.description && (
                  <p
                    dir="auto"
                    className="type-body-sm text-fg-secondary"
                  >
                    {row.description}
                  </p>
                )}
                <p className="flex flex-wrap gap-x-3 gap-y-1 type-caption text-fg-muted">
                  <span>{t("criteria.weightShort", { weight: formatScore(row.weight, locale) })}</span>
                  {row.active && <span>{t("criteria.share", { share: shares.get(row.id) ?? 0 })}</span>}
                  <span>{t("criteria.orderShort", { order: row.sortOrder })}</span>
                </p>
              </div>
              {canConfigure && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing(row)}
                >
                  {t("criteria.edit")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {editing && (
        <CriterionSheet
          criterion={editing === "new" ? null : editing}
          nextOrder={nextSortOrder(rows)}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      )}
    </>
  );
}
