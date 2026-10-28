import {
  useState,
} from "react";

import {
  ArrowLeftRight,
  Check,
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
  FormField,
  Select,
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
  HR,
} from "../../hr/hr-permissions";

import {
  useHrErrorToast,
} from "../../hr/use-hr-error-toast";

import {
  BranchFilter,
  RejectDialog,
} from "../components/attendance-ui";

import {
  useMe,
} from "../decisions/use-my-employee";

import {
  SwapCard,
} from "@onsetway/self-service";

import {
  swapActions,
} from "@onsetway/self-service";

import {
  useSwapAction,
  useSwaps,
} from "@onsetway/self-service";

import {
  SWAP_STATUSES,
  type ShiftSwap,
  type SwapStatus,
} from "@onsetway/self-service";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * SHIFT SWAPS — /attendance/shift-swaps
 * ==========================================
 *
 * GET /hr/shift-swap-requests
 * (hr.shift_swap.approve, v1.2 §4) — branch,
 * status (default: waiting for the manager).
 *
 * Each request as a card (who gives what to
 * whom). Approve moves the shifts; Reject
 * needs a reason. A manager who is one of the
 * two sees "You're part of this swap" instead
 * of the buttons. SHIFT_CHANGED (the shifts
 * moved since) comes back as a message.
 */
export function ShiftSwapsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const canApprove =
    useCan(HR.swapApprove);

  const me =
    useMe();

  const showError =
    useHrErrorToast();

  const list =
    useListUrlState([
      "status",
      "branch",
    ]);

  const status: SwapStatus | undefined =
    list.filters.status === "all"
      ? undefined
      : (SWAP_STATUSES.find(
          (entry) =>
            entry ===
            list.filters.status,
        ) ?? "pending_manager_approval");

  const query =
    useSwaps({
      status,
      branchId:
        list.filters.branch ??
        undefined,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const act =
    useSwapAction();

  const linked =
    useOpenParam();

  const [
    rejecting,
    setRejecting,
  ] =
    useState<ShiftSwap | null>(null);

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

  const approve = async (swap: ShiftSwap) => {
    try {
      await act.mutateAsync({
        id: swap.id,
        action: "approve-manager",
      });
      toast.success(
        t("swaps.approved"),
      );
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <ListPageTemplate
        title={t("swaps.title")}
        description={t(
          "swaps.description",
        )}
        total={
          query.data
            ? total
            : undefined
        }
        summary={
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <FormField
              id="swaps-status"
              label={t("swaps.statusLabel")}
              className="gap-1"
            >
              <Select
                aria-label={t(
                  "swaps.statusLabel",
                )}
                dir={i18n.dir()}
                value={status ?? "all"}
                onValueChange={(next) =>
                  list.setFilter(
                    "status",
                    next === "pending_manager_approval"
                      ? null
                      : next,
                  )
                }
                options={[
                  {
                    value: "all",
                    label: t("swaps.allStatuses"),
                  },
                  ...SWAP_STATUSES.map(
                    (entry) => ({
                      value: entry,
                      label: t(
                        `swaps.statuses.${entry}`,
                      ),
                    }),
                  ),
                ]}
              />
            </FormField>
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
            <ArrowLeftRight
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("swaps.empty"),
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
        <ul className="grid gap-3 p-3 lg:grid-cols-2">
          {rows.map(
            (swap) => {
              const can =
                swapActions(
                  swap,
                  me.employeeId,
                  canApprove,
                );

              return (
                <SwapCard
                  key={swap.id}
                  swap={swap}
                  linked={swap.id === linked}
                  note={
                    can.managerIsParty
                      ? t("swaps.youArePart")
                      : undefined
                  }
                  actions={
                    can.approveAsManager ? (
                      <>
                        <Button
                          size="sm"
                          disabled={act.isPending}
                          onClick={() => {
                            void approve(swap);
                          }}
                        >
                          <Check
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("swaps.approve")}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            setRejecting(swap)
                          }
                        >
                          <X
                            aria-hidden="true"
                            className="size-4"
                          />
                          {t("swaps.reject")}
                        </Button>
                      </>
                    ) : undefined
                  }
                />
              );
            },
          )}
        </ul>
      </ListPageTemplate>

      {rejecting && (
        <RejectDialog
          title={t("swaps.rejectTitle", {
            name: rejecting.requester.name,
          })}
          description={t(
            "swaps.rejectDescription",
          )}
          onReject={async (reason) => {
            await act.mutateAsync({
              id: rejecting.id,
              action: "reject",
              reason,
            });
            toast.success(
              t("swaps.rejected"),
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
