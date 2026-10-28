import {
  useState,
} from "react";

import {
  CalendarClock,
  Moon,
  Pencil,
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
  Badge,
  Button,
  StatusBadge,
  Switch,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatMinutes,
} from "../../../lib/branch-time";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  orderedWeekdays,
} from "@onsetway/ui";

import {
  ATT,
} from "@onsetway/self-service";

import {
  useTemplates,
} from "@onsetway/self-service";

import type {
  ShiftTemplate,
} from "@onsetway/self-service";

import {
  BranchFilter,
} from "../components/attendance-ui";

import {
  useDayNames,
  useOneBranch,
} from "../components/use-attendance-helpers";

import {
  TemplateFormSheet,
} from "./components/TemplateFormSheet";

/*
 * ==========================================
 * SHIFT TEMPLATES — /attendance/shift-templates
 * ==========================================
 *
 * GET /attendance/shift-templates (att.shift.view,
 * v1.0 §8) — per branch, "Show stopped".
 *
 * Each template: name, hours (moon = night
 * shift), days, required hours, break, grace;
 * Edit (att.shift_template.configure).
 */
export function ShiftTemplatesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    branches,
  } =
    useBranchContext();


  const canConfigure =
    useCan(ATT.templateConfigure);

  const dayNames =
    useDayNames();

  const list =
    useListUrlState([
      "branch",
      "stopped",
    ]);

  const branchId =
    list.filters.branch ??
    undefined;

  const defaultBranchId =
    useOneBranch(list.filters.branch);

  const showStopped =
    list.filters.stopped === "1";

  const query =
    useTemplates({
      branchId,
      includeInactive: showStopped,
    });

  const [
    editing,
    setEditing,
  ] =
    useState<{ template: ShiftTemplate | null } | null>(null);

  const rows =
    [...(query.data ?? [])].sort(
      (a, b) =>
        Number(b.active) - Number(a.active) ||
        a.start.localeCompare(b.start),
    );

  const branchName = (id: string) =>
    branches.find((branch) => branch.id === id)?.name ?? "—";

  return (
    <>
      <ListPageTemplate
        title={t("templates.title")}
        description={t(
          "templates.description",
        )}
        total={
          query.data
            ? rows.length
            : undefined
        }
        primaryAction={
          canConfigure ? (
            <Button
              onClick={() =>
                setEditing({
                  template: null,
                })
              }
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("templates.new")}
            </Button>
          ) : undefined
        }
        filters={
          <label className="flex items-center gap-2 type-body-sm text-fg-secondary">
            <Switch
              checked={showStopped}
              onCheckedChange={(checked) =>
                list.setFilter(
                  "stopped",
                  checked
                    ? "1"
                    : null,
                )
              }
              aria-label={t("templates.showStopped")}
            />
            {t("templates.showStopped")}
          </label>
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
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
            <CalendarClock
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("templates.empty.title"),
          description: t(
            "templates.empty.description",
          ),
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map(
            (template) => (
              <li
                key={template.id}
                className={`grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] md:items-center md:gap-6 ${
                  template.active
                    ? ""
                    : "opacity-60"
                }`}
              >
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                    {template.name}
                    {!template.active && (
                      <Badge variant="neutral">
                        {t("templates.stopped")}
                      </Badge>
                    )}
                  </p>
                  <p className="flex items-center gap-1.5 type-body-sm text-fg-secondary">
                    <span
                      dir="ltr"
                      className="tabular-nums"
                    >
                      {template.start} – {template.end}
                    </span>
                    {template.overnight && (
                      <StatusBadge
                        status="info"
                        icon={<Moon aria-hidden="true" />}
                      >
                        {t("templates.night")}
                      </StatusBadge>
                    )}
                  </p>
                  {branches.length > 1 && (
                    <p className="type-caption text-fg-muted">
                      {branchName(template.branchId)}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <div
                    className="flex flex-wrap gap-1"
                    aria-label={t("templates.fields.days")}
                  >
                    {orderedWeekdays().map(
                      (day) => (
                        <span
                          key={day}
                          className={`rounded-full px-2 py-0.5 type-caption ${
                            template.days.includes(day)
                              ? "bg-brand-soft font-semibold text-brand-primary"
                              : "bg-surface-muted text-fg-muted line-through"
                          }`}
                        >
                          {dayNames[day]}
                        </span>
                      ),
                    )}
                  </div>
                  <p className="type-caption text-fg-secondary">
                    {t("templates.summary", {
                      hours: formatMinutes(
                        template.standardMinutes,
                        locale,
                      ),
                      breakMinutes: template.breakMaxMinutes,
                      breakType: t(
                        `templates.breakTypes.${template.breakType}`,
                      ),
                    })}
                    {template.lateGrace !== null &&
                      ` · ${t("templates.ownGrace", {
                        minutes: template.lateGrace,
                      })}`}
                  </p>
                </div>

                {canConfigure && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setEditing({
                        template,
                      })
                    }
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("templates.edit")}
                  </Button>
                )}
              </li>
            ),
          )}
        </ul>
      </ListPageTemplate>

      {editing && (
        <TemplateFormSheet
          template={editing.template}
          defaultBranchId={defaultBranchId}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}
    </>
  );
}
