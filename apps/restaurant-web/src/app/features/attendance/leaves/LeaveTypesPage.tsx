import {
  useState,
} from "react";

import {
  CalendarCog,
  CalendarSync,
  Plus,
  Star,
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
  ATT,
  formatDays,
  useLeaveTypes,
  type LeaveType,
} from "@onsetway/self-service";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  LeaveTypeSheet,
} from "./components/LeaveTypeSheet";

import {
  CarryOverSheet,
} from "./components/CarryOverSheets";

/*
 * ==========================================
 * LEAVE TYPES — /settings/leave-types
 * ==========================================
 *
 * GET /attendance/leave-types
 * (att.leave_type.configure for the screen).
 * Ready-made types (annual, sick, emergency,
 * bereavement, maternity, Hajj, unpaid) +
 * your own; yearly days, paid or not, above
 * the balance allowed, and which one short
 * leaves and absences come from (★).
 *
 * W3 §6: whether what's left at year end
 * moves to the next year (cap, expiry), set
 * per type.
 */
export function LeaveTypesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canConfigure =
    useCan(ATT.leaveTypeConfigure);

  const list =
    useListUrlState([
      "inactive",
    ]);

  const includeInactive =
    list.filters.inactive === "1";

  const query =
    useLeaveTypes(includeInactive);

  const [
    editing,
    setEditing,
  ] =
    useState<LeaveType | "new" | null>(null);

  const [
    carrying,
    setCarrying,
  ] =
    useState<LeaveType | null>(null);

  const rows =
    query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("types.title")}
        description={t("types.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setEditing("new")}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("types.add")}
            </Button>
          ) : undefined
        }
        summary={
          <label className="flex min-h-10 w-full items-center justify-between gap-3 rounded-input border border-border px-3 sm:w-80">
            <span className="type-body-sm text-fg">{t("types.showInactive")}</span>
            <Switch
              checked={includeInactive}
              onCheckedChange={(checked) => list.setFilter("inactive", checked ? "1" : null)}
              aria-label={t("types.showInactive")}
            />
          </label>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <CalendarCog
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("types.empty"),
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map((type) => (
            <li
              key={type.id}
              className={`flex flex-wrap items-center justify-between gap-3 px-4 py-3 ${type.active ? "" : "opacity-60"}`}
            >
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                  {type.name}
                  {type.conversionTarget && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 type-caption text-brand-primary">
                      <Star
                        aria-hidden="true"
                        className="size-3"
                      />
                      {t("types.conversionBadge")}
                    </span>
                  )}
                  {!type.active && (
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 type-caption text-fg-secondary">
                      {t("types.inactive")}
                    </span>
                  )}
                  {type.system && (
                    <span className="rounded-full bg-surface-muted px-2 py-0.5 type-caption text-fg-secondary">
                      {t("types.system")}
                    </span>
                  )}
                </p>
                <p className="flex flex-wrap gap-x-3 gap-y-1 type-caption text-fg-secondary">
                  <span>{t("types.daysPerYear", { count: type.annualDays, days: formatDays(type.annualDays, locale) })}</span>
                  <span>{type.paid ? t("types.paidShort") : t("card.unpaid")}</span>
                  {type.allowExcess && <span>{t("types.excessShort")}</span>}
                  {type.maxConsecutiveDays && <span>{t("types.maxShort", { count: type.maxConsecutiveDays })}</span>}
                  {type.countsWeeklyOff && <span>{t("types.weeklyOffShort")}</span>}
                  {type.carryOver.enabled && (
                    <span className="inline-flex items-center gap-1 text-brand-primary">
                      <CalendarSync
                        aria-hidden="true"
                        className="size-3"
                      />
                      {type.carryOver.maxDays === null
                        ? t("carryOver.short", { count: type.carryOver.expiryMonths })
                        : t("carryOver.shortCapped", { count: type.carryOver.expiryMonths, days: formatDays(type.carryOver.maxDays, locale) })}
                    </span>
                  )}
                </p>
              </div>
              {canConfigure && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setCarrying(type)}
                  >
                    <CalendarSync
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("carryOver.open")}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(type)}
                  >
                    {t("types.edit")}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {editing && (
        <LeaveTypeSheet
          type={editing === "new" ? null : editing}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      )}

      {carrying && (
        <CarryOverSheet
          type={carrying}
          onOpenChange={(open) => {
            if (!open) setCarrying(null);
          }}
        />
      )}
    </>
  );
}
