import {
  useState,
} from "react";

import {
  CalendarClock,
  Pencil,
  Play,
  Plus,
  Repeat,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  useDayNames,
} from "@onsetway/self-service";

import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  Skeleton,
  StatusBadge,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
} from "../../../lib/idempotency";

import {
  isolate,
} from "../inventory-format";

import {
  TRF,
} from "../inventory-permissions";

import {
  BackToTransfers,
} from "./components/BackToTransfers";

import {
  RecurringFormSheet,
} from "./components/RecurringFormSheet";

import {
  useDeleteRecurring,
  useRecurring,
  useRunRecurring,
  useUpdateRecurring,
} from "./transfer-admin.queries";

import type {
  Recurring,
} from "./transfer-admin.types";

/*
 * ==========================================
 * RECURRING TRANSFERS — /inventory/transfers/recurring
 * ==========================================
 *
 * GET    /transfers/recurring           trf.recurring.view
 * POST   /transfers/recurring           trf.recurring.manage
 * PATCH  /transfers/recurring/:id       trf.recurring.manage (also on / off)
 * DELETE /transfers/recurring/:id       trf.recurring.manage
 * POST   /transfers/recurring/:id/run   trf.recurring.manage (Idempotency-Key)
 *
 * Each card: name, template, schedule, next
 * run, last run (its transfer / why it
 * failed).
 */
export function RecurringTransfersPage() {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const dayNames =
    useDayNames("long");

  const showError =
    useErrorToast();

  const canManage =
    useCan(TRF.recurringManage);

  const query =
    useRecurring();

  const update =
    useUpdateRecurring();

  const run =
    useRunRecurring();

  const remove =
    useDeleteRecurring();

  const [
    editing,
    setEditing,
  ] =
    useState<{ recurring: Recurring | null } | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<Recurring | null>(null);

  const schedule =
    (recurring: Recurring) =>
      recurring.frequency === "weekly"
        ? t("recurring.scheduleWeekly", {
            day: dayNames[recurring.weekday ?? 0] ?? "—",
          })
        : recurring.frequency === "monthly"
          ? t("recurring.scheduleMonthly", {
              day: recurring.dayOfMonth ?? 1,
            })
          : t("recurring.scheduleDaily");

  const runNow =
    async (recurring: Recurring) => {
      try {
        const result =
          await run.mutateAsync({
            id: recurring.id,
            idempotencyKey:
              createIdempotencyKey(),
          });

        if (result.error) {
          toast.error(
            t("recurring.runFailed", {
              reason: result.error,
            }),
          );

          return;
        }

        toast.success(
          result.submitted
            ? t("recurring.ranSubmitted", {
                number: isolate(result.transfer_number ?? "—"),
              })
            : t("recurring.ranDraft", {
                number: isolate(result.transfer_number ?? "—"),
              }),
        );
      } catch (error) {
        showError(error);
      }
    };

  const toggle =
    async (recurring: Recurring, isActive: boolean) => {
      try {
        await update.mutateAsync({
          id: recurring.id,
          body: {
            is_active: isActive,
          },
        });
      } catch (error) {
        showError(error);
      }
    };

  return (
    <div className="space-y-5">
      <BackToTransfers />

      <PageHeader
        title={t("recurring.title")}
        description={t(
          "recurring.description",
        )}
        actions={
          canManage ? (
            <Button
              onClick={() =>
                setEditing({
                  recurring: null,
                })
              }
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("recurring.new")}
            </Button>
          ) : undefined
        }
      />

      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : query.data.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <Repeat
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("recurring.empty.title")}
            description={t(
              "recurring.empty.description",
            )}
          />
        </div>
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {query.data.map(
            (recurring) => (
              <li
                key={recurring.id}
                className={`space-y-3 rounded-card border border-border bg-surface p-4 shadow-xs dark:shadow-none ${
                  recurring.isActive
                    ? ""
                    : "opacity-75"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-semibold text-fg">
                      {recurring.name}
                    </p>
                    <p className="type-caption text-fg-secondary">
                      {recurring.templateName ?? "—"}
                    </p>
                  </div>
                  {canManage ? (
                    <Switch
                      aria-label={t("recurring.activeLabel", {
                        name: recurring.name,
                      })}
                      checked={recurring.isActive}
                      disabled={update.isPending}
                      onCheckedChange={(checked) => {
                        void toggle(recurring, checked);
                      }}
                    />
                  ) : (
                    <StatusBadge
                      status={
                        recurring.isActive
                          ? "active"
                          : "inactive"
                      }
                    >
                      {recurring.isActive
                        ? t("recurring.active")
                        : t("recurring.paused")}
                    </StatusBadge>
                  )}
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 type-caption text-fg">
                    <Repeat
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {schedule(recurring)}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-0.5 type-caption text-fg">
                    <CalendarClock
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {t("recurring.nextRunOn", {
                      date: formatDay(recurring.nextRunOn, locale),
                    })}
                  </span>
                  {recurring.endOn && (
                    <span className="rounded-full bg-surface-muted px-2.5 py-0.5 type-caption text-fg-secondary">
                      {t("recurring.until", {
                        date: formatDay(recurring.endOn, locale),
                      })}
                    </span>
                  )}
                  {recurring.autoSubmit && (
                    <span className="rounded-full bg-brand-primary/10 px-2.5 py-0.5 type-caption text-brand-primary">
                      {t("recurring.autoSubmit")}
                    </span>
                  )}
                </div>

                {recurring.lastRunAt && (
                  <p className="type-caption text-fg-secondary">
                    {t("recurring.lastRun", {
                      when: formatDateTime(recurring.lastRunAt, locale),
                    })}
                    {recurring.lastTransferId && (
                      <>
                        {" · "}
                        <Link
                          to={`/inventory/transfers/${recurring.lastTransferId}`}
                          className="font-semibold text-brand-primary hover:underline"
                        >
                          {t("recurring.openLast")}
                        </Link>
                      </>
                    )}
                  </p>
                )}

                {recurring.lastError && (
                  <p className="flex items-start gap-1.5 rounded-control bg-danger/8 px-3 py-2 type-caption text-danger">
                    <TriangleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-3.5 shrink-0"
                    />
                    {t("recurring.lastError", {
                      reason: recurring.lastError,
                    })}
                  </p>
                )}

                {canManage && (
                  <div className="flex flex-wrap items-center gap-2 border-t border-border pt-3">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={
                        !recurring.isActive ||
                        run.isPending
                      }
                      isLoading={
                        run.isPending &&
                        run.variables?.id ===
                          recurring.id
                      }
                      onClick={() => {
                        void runNow(recurring);
                      }}
                    >
                      <Play
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t("recurring.runNow")}
                    </Button>
                    <span className="flex-1" />
                    <IconButton
                      variant="ghost"
                      size="sm"
                      icon={<Pencil />}
                      aria-label={t("recurring.edit", {
                        name: recurring.name,
                      })}
                      onClick={() =>
                        setEditing({
                          recurring,
                        })
                      }
                    />
                    <IconButton
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 />}
                      aria-label={t("recurring.delete", {
                        name: recurring.name,
                      })}
                      onClick={() =>
                        setDeleting(recurring)
                      }
                    />
                  </div>
                )}
              </li>
            ),
          )}
        </ul>
      )}

      {editing && (
        <RecurringFormSheet
          recurring={editing.recurring}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleting(null);
            }
          }}
          title={t("recurring.deleteTitle", {
            name: deleting.name,
          })}
          description={t(
            "recurring.deleteDescription",
          )}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("recurring.deleteConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(
              deleting.id,
            );

            toast.success(
              t("recurring.deleted", {
                name: deleting.name,
              }),
            );
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
