import {
  useMemo,
  useState,
} from "react";

import {
  ArrowLeftRight,
  Lightbulb,
  RefreshCw,
  TriangleAlert,
  X,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  EmptyState,
  ErrorState,
  IconButton,
  PageHeader,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  toast,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
} from "../../../lib/idempotency";

import {
  formatQty,
} from "../inventory-format";

import {
  TRF,
} from "../inventory-permissions";

import {
  BackToTransfers,
} from "./components/BackToTransfers";

import {
  TransferRoute,
} from "./components/transfer-badges";

import {
  draftsForSelection,
  groupByRoute,
  isShortAtSource,
} from "./transfer-admin-logic";

import {
  useConvertSuggestions,
  useDismissSuggestion,
  useGenerateSuggestions,
  useSuggestions,
} from "./transfer-admin.queries";

import {
  SUGGESTION_STATUSES,
  type SuggestionStatus,
} from "./transfer-admin.types";

const STATUS_TONE: Record<SuggestionStatus, StatusBadgeStatus> = {
  open: "info",
  converted: "success",
  dismissed: "inactive",
  expired: "inactive",
};

/*
 * ==========================================
 * TRANSFER SUGGESTIONS — /inventory/transfers/suggestions
 * ==========================================
 *
 * GET  /transfers/suggestions?status=        trf.suggestion.view
 * POST /transfers/suggestions/generate       trf.suggestion.manage
 * POST /transfers/suggestions/convert        trf.transfer_request.create
 *                                            (Idempotency-Key)
 * POST /transfers/suggestions/:id/dismiss    trf.suggestion.manage
 *
 * From reorder levels: a warehouse below its
 * level and one that can send. Grouped by
 * route; tick open ones and "Make drafts" →
 * one draft request per route (a request:
 * no shelf / batch — those are picked when
 * sending). A suggestion expires by itself
 * when its reorder alert closes.
 */
export function TransferSuggestionsPage() {
  const {
    t,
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

  const navigate =
    useNavigate();

  const showError =
    useErrorToast();

  const canManage =
    useCan(TRF.suggestionManage);

  const canConvert =
    useCan(TRF.create);

  const [
    status,
    setStatus,
  ] =
    useState<SuggestionStatus>("open");

  const [
    selected,
    setSelected,
  ] =
    useState<ReadonlySet<string>>(new Set());

  const query =
    useSuggestions(status);

  const generate =
    useGenerateSuggestions();

  const convert =
    useConvertSuggestions();

  const dismiss =
    useDismissSuggestion();

  const rows =
    useMemo(
      () => query.data ?? [],
      [query.data],
    );

  const groups =
    useMemo(
      () => groupByRoute(rows),
      [rows],
    );

  /*
   * Only rows still on screen and open count.
   */
  const chosen =
    useMemo(
      () =>
        new Set(
          rows
            .filter(
              (row) =>
                row.status === "open" &&
                selected.has(row.id),
            )
            .map((row) => row.id),
        ),
      [rows, selected],
    );

  const drafts =
    draftsForSelection(
      rows,
      chosen,
    );

  const toggle =
    (id: string, on: boolean) =>
      setSelected((current) => {
        const next =
          new Set(current);

        if (on) {
          next.add(id);
        } else {
          next.delete(id);
        }

        return next;
      });

  const onGenerate =
    async () => {
      try {
        const result =
          await generate.mutateAsync();

        toast.success(
          t("suggestions.generated", {
            count: result.created,
            expired: result.expired,
          }),
        );
      } catch (error) {
        showError(error);
      }
    };

  const onConvert =
    async () => {
      try {
        const result =
          await convert.mutateAsync({
            ids: [...chosen],
            idempotencyKey:
              createIdempotencyKey(),
          });

        setSelected(new Set());

        toast.success(
          t("suggestions.converted", {
            count: result.transfers.length,
          }),
        );

        if (result.transfers.length === 1 && result.transfers[0]) {
          navigate(
            `/inventory/transfers/${result.transfers[0].id}`,
          );
        }
      } catch (error) {
        showError(error);
      }
    };

  const onDismiss =
    async (id: string) => {
      try {
        await dismiss.mutateAsync(id);
        toggle(id, false);
        toast.success(
          t("suggestions.dismissed"),
        );
      } catch (error) {
        showError(error);
      }
    };

  return (
    <div className="space-y-5">
      <BackToTransfers />

      <PageHeader
        title={t("suggestions.title")}
        description={t(
          "suggestions.description",
        )}
        actions={
          canManage ? (
            <Button
              variant="outline"
              isLoading={generate.isPending}
              onClick={() => {
                void onGenerate();
              }}
            >
              <RefreshCw
                aria-hidden="true"
                className="size-4"
              />
              {t("suggestions.generate")}
            </Button>
          ) : undefined
        }
      />

      <SegmentedControl
        aria-label={t("suggestions.statusLabel")}
        dir={i18n.dir()}
        size="sm"
        value={status}
        onValueChange={(value) => {
          setStatus(value as SuggestionStatus);
          setSelected(new Set());
        }}
        options={SUGGESTION_STATUSES.map(
          (entry) => ({
            value: entry,
            label: t(
              `suggestions.statuses.${entry}`,
            ),
          }),
        )}
      />

      {status === "open" &&
        canConvert &&
        chosen.size > 0 && (
          <div className="sticky top-2 z-10 flex flex-wrap items-center justify-between gap-3 rounded-card border border-brand-primary/30 bg-surface p-3 shadow-sm">
            <p className="type-body-sm text-fg">
              {t("suggestions.selected", {
                count: chosen.size,
              })}
              {" · "}
              <span className="text-fg-secondary">
                {t("suggestions.draftsHint", {
                  count: drafts,
                })}
              </span>
            </p>
            <Button
              size="sm"
              isLoading={convert.isPending}
              onClick={() => {
                void onConvert();
              }}
            >
              <ArrowLeftRight
                aria-hidden="true"
                className="size-4"
              />
              {t("suggestions.convert")}
            </Button>
          </div>
        )}

      {query.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-32 w-full" />
          <Skeleton className="h-32 w-full" />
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
      ) : groups.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState
            icon={
              <Lightbulb
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("suggestions.empty.title")}
            description={t(
              "suggestions.empty.description",
            )}
          />
        </div>
      ) : (
        <div className="space-y-4">
          {groups.map(
            (group) => (
              <section
                key={group.key}
                className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none"
              >
                <header className="border-b border-border bg-surface-muted px-4 py-2.5">
                  <TransferRoute
                    from={group.from}
                    to={group.to}
                    className="type-body-sm font-semibold text-fg"
                  />
                </header>
                <ul className="divide-y divide-table-divider">
                  {group.rows.map(
                    (row) => {
                      const selectable =
                        row.status === "open" &&
                        canConvert;

                      return (
                        <li
                          key={row.id}
                          className="flex items-center gap-3 px-4 py-3"
                        >
                          {selectable && (
                            <Checkbox
                              aria-label={t("suggestions.pick", {
                                name: row.itemName,
                              })}
                              checked={chosen.has(row.id)}
                              onCheckedChange={(checked) =>
                                toggle(row.id, checked === true)
                              }
                            />
                          )}
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="truncate type-body-sm font-medium text-fg">
                              {row.itemName}
                            </p>
                            <p className="type-caption text-fg-secondary">
                              {t("suggestions.qtyLine", {
                                qty: formatQty(row.suggestedQty, locale),
                                available:
                                  row.sourceAvailableQty === null
                                    ? "—"
                                    : formatQty(row.sourceAvailableQty, locale),
                              })}
                            </p>
                            {isShortAtSource(row) && (
                              <p className="flex items-center gap-1 type-caption text-warning">
                                <TriangleAlert
                                  aria-hidden="true"
                                  className="size-3.5"
                                />
                                {t("suggestions.short")}
                              </p>
                            )}
                          </div>
                          {row.status === "converted" && row.transferId ? (
                            <Link
                              to={`/inventory/transfers/${row.transferId}`}
                              className="type-caption font-semibold text-brand-primary hover:underline"
                            >
                              {t("suggestions.openTransfer")}
                            </Link>
                          ) : row.status !== "open" ? (
                            <StatusBadge status={STATUS_TONE[row.status] ?? "inactive"}>
                              {t(`suggestions.statuses.${row.status}`)}
                            </StatusBadge>
                          ) : null}
                          {row.status === "open" && canManage && (
                            <IconButton
                              variant="ghost"
                              size="sm"
                              icon={<X />}
                              aria-label={t("suggestions.dismiss", {
                                name: row.itemName,
                              })}
                              disabled={dismiss.isPending}
                              onClick={() => {
                                void onDismiss(row.id);
                              }}
                            />
                          )}
                        </li>
                      );
                    },
                  )}
                </ul>
              </section>
            ),
          )}
        </div>
      )}
    </div>
  );
}
