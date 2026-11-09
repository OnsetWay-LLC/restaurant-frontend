import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Select,
  Skeleton,
} from "@onsetway/ui";

import {
  Section,
} from "../menu/menu-ui";

import {
  RCP,
  useAuditTrail,
  useCompareVersions,
  useVersions,
  type AuditEvent,
  type Change,
  type RecipeDetail,
  type VersionCompare,
} from "./recipes-common";

import {
  EVENT_TYPES,
  plainQty,
} from "./recipes-logic";

import {
  VersionBadge,
} from "./recipes-ui";


const PAGE = 20;

function value(change: Change["before"]): string {
  if (change === null || change === undefined || change === "") return "—";

  return typeof change === "number" || /^-?\d+(\.\d+)?$/.test(String(change)) ? plainQty(change) : String(change);
}

/*
 * What a version changed compared to another:
 * fields, ingredients added, removed or changed,
 * and the spec card.
 */
export function CompareView({
  compare,
}: {
  compare: VersionCompare;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const changeLine =
    (change: Change, prefix: string) => (
      <li key={`${prefix}-${change.field}`}>
        <span className="text-fg-secondary">{t(`${prefix}.${change.field}`, { defaultValue: change.field })}: </span>
        <bdi dir="auto">{value(change.before)}</bdi>
        {i18n.dir() === "rtl" ? " ← " : " → "}
        <bdi
          dir="auto"
          className="font-semibold text-fg"
        >
          {value(change.after)}
        </bdi>
      </li>
    );

  const empty =
    !compare.fields.length && !compare.ingredients.added.length && !compare.ingredients.removed.length && !compare.ingredients.changed.length && !compare.spec_card.length;

  if (empty) return <p className="type-body-sm text-fg-secondary">{t("history.noDiff")}</p>;

  return (
    <div className="space-y-3 type-body-sm">
      {compare.fields.length > 0 && <ul className="space-y-1">{compare.fields.map((change) => changeLine(change, "history.fields"))}</ul>}
      {compare.ingredients.added.map((row) => (
        <p key={`add-${row.inventory_item_id}`}>
          <Badge variant="success">{t("history.added")}</Badge> <bdi className="font-semibold text-fg">{row.item_name}</bdi> <span dir="ltr">{plainQty(row.net_qty)}</span>
        </p>
      ))}
      {compare.ingredients.removed.map((row) => (
        <p key={`del-${row.inventory_item_id}`}>
          <Badge variant="danger">{t("history.removed")}</Badge> <bdi className="font-semibold text-fg">{row.item_name}</bdi>
        </p>
      ))}
      {compare.ingredients.changed.map((row) => (
        <div key={`chg-${row.inventory_item_id}`}>
          <p>
            <Badge variant="warning">{t("history.changed")}</Badge> <bdi className="font-semibold text-fg">{row.item_name}</bdi>
          </p>
          <ul className="ms-4 space-y-0.5">{row.changes.map((change) => changeLine(change, "history.lineFields"))}</ul>
        </div>
      ))}
      {compare.spec_card.length > 0 && (
        <div>
          <p className="font-semibold text-fg">{t("history.card")}</p>
          <ul className="ms-4 space-y-0.5">{compare.spec_card.map((change) => changeLine(change, "history.cardFields"))}</ul>
        </div>
      )}
    </div>
  );
}

function eventLine(event: AuditEvent, t: (key: string, options?: Record<string, unknown>) => string): string {
  const details = event.details ?? {};
  const base = t(`history.events.${event.event_type}`, { defaultValue: event.event_type, no: event.version_no ?? "" });
  const extra = details.reason ? t("approvals.reasonIs", { reason: details.reason }) : details.branch_name ? String(details.branch_name) : details.substitute_item_name ? String(details.substitute_item_name) : details.production_no ? String(details.production_no) : "";

  return extra ? `${base} · ${extra}` : base;
}

/*
 * ==========================================
 * RECIPE — HISTORY (§14)
 * ==========================================
 */
export function RecipeHistoryTab({
  recipe,
}: {
  recipe: RecipeDetail;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const canAudit =
    useCan(RCP.auditView);

  const [
    type,
    setType,
  ] =
    useState("all");

  const [
    page,
    setPage,
  ] =
    useState(1);

  const trail =
    useAuditTrail(recipe.id, { event_type: type === "all" ? undefined : type, page, limit: PAGE }, canAudit);

  const versions =
    useVersions(recipe.id);

  const list =
    versions.data ?? [];

  const [
    from,
    setFrom,
  ] =
    useState("");

  const [
    to,
    setTo,
  ] =
    useState("");

  const fromId =
    from || list[1]?.id || "";

  const toId =
    to || list[0]?.id || "";

  const compare =
    useCompareVersions(recipe.id, fromId, toId);

  const options =
    list.map((version) => ({ value: version.id, label: t(`versions.status.${version.status}`, { no: version.version_no }) }));

  const pages =
    Math.max(1, Math.ceil((trail.data?.total ?? 0) / PAGE));

  return (
    <div className="space-y-5">
      <Section
        title={t("history.versionsTitle")}
        description={t("history.versionsHint")}
      >
        <div className="flex flex-wrap gap-2">
          {list.map((version) => (
            <VersionBadge
              key={version.id}
              status={version.status}
              versionNo={version.version_no}
            />
          ))}
        </div>
        {list.length > 1 ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                id="compare-from"
                label={t("history.from")}
              >
                <Select
                  aria-label={t("history.from")}
                  dir={i18n.dir()}
                  value={fromId}
                  onValueChange={setFrom}
                  options={options}
                />
              </FormField>
              <FormField
                id="compare-to"
                label={t("history.to")}
              >
                <Select
                  aria-label={t("history.to")}
                  dir={i18n.dir()}
                  value={toId}
                  onValueChange={setTo}
                  options={options}
                />
              </FormField>
            </div>
            {fromId === toId ? (
              <p className="type-body-sm text-fg-secondary">{t("history.pickTwo")}</p>
            ) : compare.isPending ? (
              <Skeleton className="h-24 w-full" />
            ) : compare.isError ? (
              <QueryErrorState
                error={compare.error}
                onRetry={() => {
                  void compare.refetch();
                }}
              />
            ) : (
              <CompareView compare={compare.data} />
            )}
          </>
        ) : (
          <p className="type-body-sm text-fg-secondary">{t("history.oneVersion")}</p>
        )}
      </Section>

      {canAudit && (
        <Section
          title={t("history.eventsTitle")}
          aside={
            <Select
              aria-label={t("history.eventType")}
              dir={i18n.dir()}
              value={type}
              onValueChange={(next) => {
                setType(next);
                setPage(1);
              }}
              options={[{ value: "all", label: t("history.allEvents") }, ...EVENT_TYPES.map((code) => ({ value: code, label: t(`history.types.${code}`) }))]}
            />
          }
        >
          {trail.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : trail.isError ? (
            <QueryErrorState
              error={trail.error}
              onRetry={() => {
                void trail.refetch();
              }}
            />
          ) : trail.data.total === 0 ? (
            <p className="type-body-sm text-fg-secondary">{t("history.noEvents")}</p>
          ) : (
            <>
              <ul className="divide-y divide-border">
                {trail.data.items.map((event, index) => (
                  <li
                    key={`${event.event_type}-${event.occurred_at}-${index}`}
                    className="flex flex-wrap items-start justify-between gap-2 py-2"
                  >
                    <span>
                      <span className="block type-body-sm font-semibold text-fg">{eventLine(event, t)}</span>
                      <span className="type-caption text-fg-secondary">{event.actor_name ?? t("history.system")}</span>
                    </span>
                    <span className="type-caption text-fg-secondary">{formatDateTime(event.occurred_at, language)}</span>
                  </li>
                ))}
              </ul>
              {pages > 1 && (
                <div className="flex items-center justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page <= 1}
                    onClick={() => setPage(page - 1)}
                  >
                    {t("history.newer")}
                  </Button>
                  <span className="type-caption text-fg-secondary">{t("history.page", { page, pages })}</span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page >= pages}
                    onClick={() => setPage(page + 1)}
                  >
                    {t("history.older")}
                  </Button>
                </div>
              )}
            </>
          )}
        </Section>
      )}
    </div>
  );
}
