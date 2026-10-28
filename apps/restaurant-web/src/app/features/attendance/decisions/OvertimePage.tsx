import {
  useState,
} from "react";

import {
  Check,
  Timer,
  X,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  SegmentedControl,
  StatusBadge,
  toast,
  useLinkedItem,
} from "@onsetway/ui";

import {
  formatMinutes,
} from "../../../lib/branch-time";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  useOpenParam,
} from "../../../lib/use-open-param";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useHrErrorToast,
} from "../../hr/use-hr-error-toast";

import {
  ATT,
} from "@onsetway/self-service";

import {
  DECISION_TABS,
  decisionActions,
} from "@onsetway/self-service";

import {
  useDecideOvertime,
  useOvertime,
} from "@onsetway/self-service";

import type {
  Overtime,
} from "@onsetway/self-service";

import {
  BranchFilter,
  DecisionBadge,
  RejectDialog,
} from "../components/attendance-ui";

import {
  useMe,
} from "./use-my-employee";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * OVERTIME — /attendance/overtime
 * ==========================================
 *
 * GET /attendance/overtime-records
 * (att.overtime.approve, v1.0 §11) — Waiting /
 * Approved / Rejected, branch.
 *
 * A record is made when the net time beats the
 * required time by the branch's minimum. Each:
 * who, the day and its type, the minutes and
 * the multiplier. Approve / Reject (reason).
 * If a correction changes it after approval it
 * comes back to Waiting (said in a note).
 */
export function OvertimePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canDecide =
    useCan(ATT.overtimeApprove);

  const me =
    useMe();

  const showError =
    useHrErrorToast();

  const list =
    useListUrlState([
      "status",
      "branch",
    ]);

  const status =
    DECISION_TABS.find(
      (entry) =>
        entry ===
        list.filters.status,
    ) ?? "pending_approval";

  const query =
    useOvertime({
      status,
      branchId:
        list.filters.branch ??
        undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const decide =
    useDecideOvertime();

  const [
    rejecting,
    setRejecting,
  ] =
    useState<Overtime | null>(null);

  const rows =
    query.data?.items ?? [];

  /*
   * The record a notification points to:
   * scrolled to and highlighted.
   */
  const linked =
    useOpenParam();

  const mark =
    useLinkedItem(rows.some((row) => row.id === linked));

  const total =
    query.data?.total ?? 0;

  const pageCount =
    Math.max(
      1,
      Math.ceil(
        total /
          PAGE_SIZE,
      ),
    );

  const approve = async (row: Overtime) => {
    try {
      await decide.mutateAsync({
        id: row.id,
      });
      toast.success(
        t("overtime.approved", {
          name: row.employeeName,
        }),
      );
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <ListPageTemplate
        title={t("overtime.title")}
        description={t(
          "overtime.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        filters={
          <div className="w-full sm:w-[30rem]">
            <SegmentedControl
              aria-label={t(
                "corrections.statusLabel",
              )}
              dir={i18n.dir()}
              size="sm"
              value={status}
              onValueChange={(value) =>
                list.setFilter(
                  "status",
                  value === "pending_approval"
                    ? null
                    : value,
                )
              }
              options={DECISION_TABS.map(
                (entry) => ({
                  value: entry,
                  label: t(
                    `decisions.${entry}`,
                  ),
                  count:
                    entry === status
                      ? query.data?.total
                      : undefined,
                }),
              )}
            />
          </div>
        }
        summary={
          <div className="space-y-3">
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
            <InfoBanner
              tone="neutral"
              title={t("overtime.note")}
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
            <Timer
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            `overtime.empty.${status}`,
          ),
        }}
        pagination={{
          page: Math.min(
            list.page,
            pageCount,
          ),
          pageCount,
          onPageChange:
            list.setPage,
        }}
      >
        <ul className="divide-y divide-table-divider">
          {rows.map(
            (row) => {
              const can =
                decisionActions(
                  row,
                  canDecide,
                  me.employeeId,
                );

              return (
                <li
                  key={row.id}
                  ref={row.id === linked ? mark.ref : undefined}
                  className={`grid gap-3 px-4 py-3.5 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] md:items-center md:gap-6 ${row.id === linked ? mark.className : ""}`}
                >
                  <div className="min-w-0 space-y-1">
                    <Link
                      to={`/hr/employees/${row.employeeId}?tab=attendance`}
                      className="block truncate font-semibold text-fg hover:text-brand-primary"
                    >
                      {row.employeeName}
                    </Link>
                    <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg-secondary">
                      {formatDay(row.workDate, locale, {
                        weekday: "short",
                        day: "numeric",
                        month: "short",
                      })}
                      {row.dayType !== "normal_day" && (
                        <StatusBadge status="info">
                          {t(`dayTypes.${row.dayType}`)}
                        </StatusBadge>
                      )}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <p className="type-body font-semibold tabular-nums text-fg">
                      {formatMinutes(row.minutes, locale)}
                      <span className="ms-2 type-body-sm font-normal text-fg-secondary">
                        × {Number(row.multiplier)}
                      </span>
                    </p>
                    <DecisionBadge status={row.status} />
                    {row.status === "rejected" && row.rejectionReason && (
                      <p className="type-caption text-danger">
                        {t("corrections.rejectedBecause", {
                          reason: row.rejectionReason,
                        })}
                      </p>
                    )}
                  </div>
                  <div className="md:justify-self-end">
                    {can.own ? (
                      <span className="type-caption text-fg-muted">
                        {t("corrections.yours")}
                      </span>
                    ) : can.approve ? (
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          onClick={() => {
                            void approve(row);
                          }}
                          disabled={decide.isPending}
                        >
                          <Check
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("corrections.approve")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setRejecting(row)
                          }
                        >
                          <X
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("corrections.reject")}
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </li>
              );
            },
          )}
        </ul>
      </ListPageTemplate>

      {rejecting && (
        <RejectDialog
          title={t("overtime.rejectTitle", {
            name: rejecting.employeeName,
          })}
          description={t(
            "overtime.rejectDescription",
          )}
          onReject={async (reason) => {
            await decide.mutateAsync({
              id: rejecting.id,
              reject: reason,
            });
            toast.success(
              t("overtime.rejected"),
            );
            setRejecting(null);
          }}
          onError={showError}
          onOpenChange={(open) => {
            if (!open) {
              setRejecting(null);
            }
          }}
        />
      )}
    </>
  );
}
