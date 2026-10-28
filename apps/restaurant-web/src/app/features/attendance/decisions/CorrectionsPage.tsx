import {
  useState,
} from "react";

import {
  Check,
  FilePenLine,
  X,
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
  SegmentedControl,
  toast,
} from "@onsetway/ui";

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
  useCorrections,
  useDecideCorrection,
} from "@onsetway/self-service";

import type {
  Correction,
} from "@onsetway/self-service";

import {
  BranchFilter,
  RejectDialog,
} from "../components/attendance-ui";

import {
  useMe,
} from "./use-my-employee";

const PAGE_SIZE = 20;

import {
  CorrectionRow,
} from "@onsetway/self-service";

/*
 * ==========================================
 * CORRECTION REQUESTS — /attendance/corrections
 * ==========================================
 *
 * GET /attendance/correction-requests
 * (att.correction.approve, v1.0 §10) —
 * Waiting / Approved / Rejected, branch.
 *
 * Each request: who, the day, what they ask
 * (add a missing punch, or replace one), the
 * time asked (branch time), the reason.
 * Approve adds the punch (and voids the one it
 * replaces); Reject needs a reason. Nobody
 * decides on their own request.
 */
export function CorrectionsPage() {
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
    useCan(ATT.correctionApprove);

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
    (DECISION_TABS.find(
      (entry) =>
        entry ===
        list.filters.status,
    ) ?? "pending_approval");

  const query =
    useCorrections({
      status,
      branchId:
        list.filters.branch ??
        undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const decide =
    useDecideCorrection();

  const linked =
    useOpenParam();

  const [
    rejecting,
    setRejecting,
  ] =
    useState<Correction | null>(null);

  const rows =
    query.data?.items ?? [];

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

  const approve = async (row: Correction) => {
    try {
      await decide.mutateAsync({
        id: row.id,
      });
      toast.success(
        t("corrections.approved", {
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
        title={t("corrections.title")}
        description={t(
          "corrections.description",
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
            <FilePenLine
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t(
            `corrections.empty.${status}`,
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

              const own =
                can.own ||
                (row.status === "pending_approval" &&
                  canDecide &&
                  me.userId === row.createdBy);

              return (
                <CorrectionRow
                  key={row.id}
                  row={row}
                  locale={locale}
                  linked={row.id === linked}
                  actions={
                    own ? (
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
                    ) : null
                  }
                />
              );
            },
          )}
        </ul>
      </ListPageTemplate>

      {rejecting && (
        <RejectDialog
          title={t("corrections.rejectTitle", {
            name: rejecting.employeeName,
          })}
          description={t(
            "corrections.rejectDescription",
          )}
          onReject={async (reason) => {
            await decide.mutateAsync({
              id: rejecting.id,
              reject: reason,
            });
            toast.success(
              t("corrections.rejected"),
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
