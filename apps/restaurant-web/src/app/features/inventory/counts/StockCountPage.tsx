import {
  useMemo,
  useState,
} from "react";

import {
  Check,
  CircleCheck,
  CircleX,
  ClipboardCheck,
  ClipboardList,
  Equal,
  Hourglass,
  ListChecks,
  PackagePlus,
  Save,
  Search,
  Send,
  Snowflake,
  TrendingDown,
  TrendingUp,
  Undo2,
  X,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  ConfirmDialog,
  InfoBanner,
  Input,
  StatTile,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useMoney,
} from "../../../lib/money";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  isolate,
} from "../inventory-format";

import {
  INV,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  AddCountLineSheet,
} from "./components/AddCountLineSheet";

import {
  CountActionDialog,
} from "./components/CountActionDialog";

import {
  CountStatusBadge,
  CountTypeBadge,
  VarianceChip,
} from "./components/count-badges";

import {
  buildCountPatch,
  COUNT_LINE_FILTERS,
  countActions,
  type CountEdits,
  type CountLineFilter,
  countStats,
  effectiveCounted,
  filterCountLines,
  groupCountLines,
  lineVariance,
  notCountedFromError,
  varianceTone,
} from "./count-logic";

import {
  useCount,
  useSaveCountLines,
} from "./counts.queries";

import type {
  Count,
  CountLine,
} from "./counts.types";

import {
  useIsMyTurn,
  useSubmitForApproval,
} from "../../approvals/approvals.queries";

import {
  currentStep,
} from "../../approvals/approvals-logic";

import {
  DecisionDialog,
} from "../../approvals/components/DecisionDialog";

import type {
  Decision,
} from "../../approvals/approvals.api";

import {
  ApprovalPath,
} from "../../approvals/components/ApprovalPath";

/*
 * ==========================================
 * COUNT SHEET — /inventory/counts/:id
 * ==========================================
 *
 * GET /inventory/stock-counts/:id
 * (inv.count.update, v1.5 §2.6)
 *
 * Header: number, warehouse (+ shelf), kind,
 * status; Approve (inv.count.approve) ·
 * Cancel (inv.count.create) while open.
 *
 * Tiles: lines, counted, shortages,
 * surpluses (live while typing); the value
 * of the differences once approved.
 *
 * The sheet, shelf by shelf: item, batch,
 * expiry, book quantity, "Counted" box,
 * difference (red short · green over).
 * - "Blind count" (default while open): book
 *   quantity and difference hidden, so
 *   people count what they see
 * - filters: all · not counted · with a
 *   difference; search item / batch
 * - "Add stock we found" (POST …/lines)
 * - typed values stay on screen until
 *   "Save" (PATCH …/lines, many at once);
 *   leaving asks first
 */
export function StockCountPage() {
  const {
    countId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const query =
    useCount(
      countId,
    );

  const count =
    query.data;

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const money =
    useMoney();

  const save =
    useSaveCountLines(
      countId,
    );

  const can = {
    update:
      useCan(INV.countUpdate),
    approve:
      useCan(INV.countApprove),
    create:
      useCan(INV.countCreate),
  };

  const myTurn =
    useIsMyTurn(
      "inv_stock_count",
      count?.status === "pending_approval" ? count.id : null,
    );

  const [
    deciding,
    setDeciding,
  ] =
    useState<Decision | "submit" | null>(null);

  const actions =
    count
      ? countActions(
          count.status,
          can,
          {
            mode: count.approval?.mode ?? null,
            myTurn,
          },
        )
      : null;

  const [
    edits,
    setEdits,
  ] =
    useState<CountEdits>({});

  const [
    invalid,
    setInvalid,
  ] =
    useState<string[]>([]);

  const [
    filter,
    setFilter,
  ] =
    useState<CountLineFilter>("all");

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    showBook,
    setShowBook,
  ] =
    useState(false);

  const [
    dialog,
    setDialog,
  ] =
    useState<"approve" | "cancel" | "reverse" | "add" | null>(null);

  const lines =
    useMemo(
      () => count?.lines ?? [],
      [count],
    );

  const patch =
    useMemo(
      () =>
        buildCountPatch(
          lines,
          edits,
        ),
      [lines, edits],
    );

  const dirty =
    patch.lines.length > 0 ||
    patch.invalid.length > 0;

  const stats =
    countStats(
      lines,
      edits,
    );

  const open =
    count?.status === "open";

  /*
   * Book quantities and differences: hidden
   * while counting blind; always shown once
   * closed.
   */
  const revealBook =
    !open || showBook;

  const visible =
    useMemo(
      () =>
        groupCountLines(
          filterCountLines(
            lines,
            edits,
            revealBook
              ? filter
              : filter === "variance"
                ? "all"
                : filter,
            search,
          ),
          lookups.locale,
        ),
      [lines, edits, filter, search, revealBook, lookups.locale],
    );

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "COUNT_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  const onSave =
    async () => {
      if (patch.invalid.length > 0) {
        setInvalid(patch.invalid);
        toast.error(
          t("counts.sheet.invalid", {
            count:
              patch.invalid.length,
          }),
        );

        return;
      }

      try {
        await save.mutateAsync(
          patch.lines,
        );

        setEdits({});
        setInvalid([]);
        toast.success(
          t("counts.sheet.saved", {
            count:
              patch.lines.length,
          }),
        );
      } catch (error) {
        const mapped =
          mapServerError(
            error,
          );

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }
    };

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !count
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/inventory/counts",
          label: t("counts.sheet.back"),
        }}
        tabsLabel={t("counts.sheet.tabsLabel")}
        header={{
          title: count ? (
            <span
              dir="ltr"
              className="font-mono"
            >
              {count.number}
            </span>
          ) : (
            ""
          ),
          subtitle: count
            ? [
                count.warehouseName,
                count.locationCode
                  ? `${t("counts.shelfOnly")} ${isolate(count.locationCode)}`
                  : null,
              ]
                .filter(Boolean)
                .join(" · ")
            : undefined,
          badges: count ? (
            <>
              <CountTypeBadge
                type={count.type}
              />
              <CountStatusBadge
                status={count.status}
              />
            </>
          ) : undefined,
          actions:
            count && actions ? (
              <div className="flex flex-wrap gap-2">
                {actions.decide && (
                  <>
                    <Button
                      onClick={() =>
                        setDeciding("approve")
                      }
                    >
                      <Check
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t("counts.actions.approveLevel")}
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() =>
                        setDeciding("reject")
                      }
                    >
                      <X
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t("counts.actions.reject")}
                    </Button>
                  </>
                )}
                {actions.submit && (
                  <Button
                    disabled={dirty}
                    title={
                      dirty
                        ? t("counts.sheet.saveFirst")
                        : undefined
                    }
                    onClick={() =>
                      setDeciding("submit")
                    }
                  >
                    <Send
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("counts.actions.submit.button")}
                  </Button>
                )}
                {actions.approve && (
                  <Button
                    disabled={dirty}
                    title={
                      dirty
                        ? t("counts.sheet.saveFirst")
                        : undefined
                    }
                    onClick={() =>
                      setDialog("approve")
                    }
                  >
                    <ClipboardCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("counts.actions.approve.button")}
                  </Button>
                )}
                {actions.cancel && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      setDialog("cancel")
                    }
                  >
                    <CircleX
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("counts.actions.cancel.button")}
                  </Button>
                )}
                {actions.reverse && (
                  <Button
                    variant="destructive-outline"
                    onClick={() =>
                      setDialog("reverse")
                    }
                  >
                    <Undo2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("counts.actions.reverse.button")}
                  </Button>
                )}
              </div>
            ) : undefined,
        }}
        notices={
          count ? (
            <StatusNotice
              count={count}
              locale={lookups.locale}
            />
          ) : undefined
        }
        tabs={
          count
            ? [
                {
                  value: "sheet",
                  label: t("counts.sheet.tab"),
                  icon: (
                    <ListChecks
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  count:
                    lines.length,
                  content: (
                    <div className="space-y-5">
                      {count.approval?.mode === "policy" && (
                        <ApprovalPath approval={count.approval} />
                      )}

                      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                        <StatTile
                          icon={<ClipboardList />}
                          label={t("counts.stats.counted")}
                          value={`${stats.counted} / ${stats.total}`}
                          valueDir="ltr"
                        />
                        {revealBook ? (
                          <>
                            <StatTile
                              icon={<TrendingDown />}
                              label={t("counts.stats.shortage")}
                              value={stats.shortage}
                            />
                            <StatTile
                              icon={<TrendingUp />}
                              label={t("counts.stats.surplus")}
                              value={stats.surplus}
                            />
                          </>
                        ) : (
                          <StatTile
                            icon={<ClipboardList />}
                            label={t("counts.stats.notCounted")}
                            value={stats.notCounted}
                          />
                        )}
                        {count.status === "posted" ? (
                          <StatTile
                            icon={<Equal />}
                            label={t("counts.stats.value")}
                            value={
                              count.totalVarianceValue
                                ? `${money.format(
                                    count.totalVarianceValue,
                                  )} ${money.currency ?? ""}`
                                : "—"
                            }
                          />
                        ) : revealBook ? (
                          <StatTile
                            icon={<Equal />}
                            label={t("counts.stats.match")}
                            value={stats.match}
                          />
                        ) : null}
                      </div>

                      {count.notes && (
                        <p className="rounded-card border border-border bg-surface-muted/50 px-4 py-3 type-body-sm text-fg">
                          {count.notes}
                        </p>
                      )}

                      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                          <div className="relative sm:w-72">
                            <Search
                              aria-hidden="true"
                              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
                            />
                            <Input
                              type="search"
                              aria-label={t("counts.sheet.search")}
                              placeholder={t("counts.sheet.search")}
                              value={search}
                              onChange={(event) =>
                                setSearch(
                                  event.target.value,
                                )
                              }
                              className="ps-9"
                            />
                          </div>
                          <div
                            role="group"
                            aria-label={t("counts.sheet.filter")}
                            className="flex flex-wrap gap-2"
                          >
                            {COUNT_LINE_FILTERS.filter(
                              (value) =>
                                revealBook ||
                                value !== "variance",
                            ).map(
                              (value) => (
                                <ChoiceChip
                                  key={value}
                                  selected={
                                    filter === value
                                  }
                                  onClick={() =>
                                    setFilter(value)
                                  }
                                >
                                  {t(
                                    `counts.sheet.filters.${value}`,
                                  )}
                                </ChoiceChip>
                              ),
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          {open && (
                            <label className="inline-flex items-center gap-2 type-body-sm text-fg-secondary">
                              <Switch
                                checked={showBook}
                                onCheckedChange={
                                  setShowBook
                                }
                              />
                              {t("counts.sheet.showBook")}
                            </label>
                          )}
                          {actions?.edit && (
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() =>
                                setDialog("add")
                              }
                            >
                              <PackagePlus
                                aria-hidden="true"
                                className="size-4"
                              />
                              {t("counts.add.button")}
                            </Button>
                          )}
                        </div>
                      </div>

                      {open &&
                        !showBook && (
                          <p className="type-caption text-fg-muted">
                            {t("counts.sheet.blindHint")}
                          </p>
                        )}

                      {visible.length === 0 ? (
                        <p className="rounded-card border border-dashed border-border px-4 py-8 text-center type-body-sm text-fg-muted">
                          {lines.length === 0
                            ? t("counts.sheet.noLines")
                            : t("counts.sheet.noMatches")}
                        </p>
                      ) : (
                        <div className="space-y-4">
                          {visible.map(
                            (group) => (
                              <section
                                key={group.key}
                                className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none"
                              >
                                <header className="flex items-center justify-between gap-3 border-b border-border bg-surface-muted/60 px-4 py-2.5">
                                  <h3 className="type-label text-fg">
                                    {group.code ? (
                                      <>
                                        <span
                                          dir="ltr"
                                          className="font-mono"
                                        >
                                          {group.code}
                                        </span>
                                        {group.name && (
                                          <span className="font-normal text-fg-secondary">
                                            {" — "}
                                            {group.name}
                                          </span>
                                        )}
                                      </>
                                    ) : (
                                      t("locations.unassigned")
                                    )}
                                  </h3>
                                  <span className="type-caption text-fg-muted">
                                    {t("counts.sheet.linesCount", {
                                      count:
                                        group.lines.length,
                                    })}
                                  </span>
                                </header>
                                <ul className="divide-y divide-table-divider">
                                  {group.lines.map(
                                    (line) => (
                                      <LineRow
                                        key={line.id}
                                        line={line}
                                        count={count}
                                        edits={edits}
                                        invalid={invalid.includes(
                                          line.id,
                                        )}
                                        editable={Boolean(
                                          actions?.edit,
                                        )}
                                        revealBook={
                                          revealBook
                                        }
                                        onChange={(value) => {
                                          setEdits(
                                            (current) => ({
                                              ...current,
                                              [line.id]:
                                                value,
                                            }),
                                          );
                                          setInvalid(
                                            (current) =>
                                              current.filter(
                                                (id) =>
                                                  id !==
                                                  line.id,
                                              ),
                                          );
                                        }}
                                      />
                                    ),
                                  )}
                                </ul>
                              </section>
                            ),
                          )}
                        </div>
                      )}

                      {actions?.edit &&
                        dirty && (
                          <div className="sticky bottom-0 z-20 rounded-card border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur dark:shadow-none">
                            <div className="flex flex-wrap items-center justify-end gap-2">
                              <p className="me-auto type-body-sm text-fg">
                                {t("counts.sheet.unsaved", {
                                  count:
                                    patch.lines.length +
                                    patch.invalid.length,
                                })}
                              </p>
                              <Button
                                variant="ghost"
                                disabled={
                                  save.isPending
                                }
                                onClick={() => {
                                  setEdits({});
                                  setInvalid([]);
                                }}
                              >
                                <Undo2
                                  aria-hidden="true"
                                  className="size-4"
                                />
                                {t("counts.sheet.discard")}
                              </Button>
                              <Button
                                isLoading={
                                  save.isPending
                                }
                                onClick={() => {
                                  void onSave();
                                }}
                              >
                                <Save
                                  aria-hidden="true"
                                  className="size-4"
                                />
                                {t("counts.sheet.save")}
                              </Button>
                            </div>
                          </div>
                        )}
                    </div>
                  ),
                },
              ]
            : []
        }
      />

      <LeavePageGuard
        when={dirty}
      />

      {count &&
        (dialog === "approve" ||
          dialog === "cancel" ||
          dialog === "reverse") && (
          <CountActionDialog
            key={dialog}
            count={count}
            action={dialog}
            onOpenChange={(next) => {
              if (!next) {
                setDialog(null);
              }
            }}
          />
        )}

      {count &&
        (deciding === "approve" ||
          deciding === "reject") && (
          <DecisionDialog
            key={deciding}
            documentType="inv_stock_count"
            documentId={count.id}
            documentNumber={count.number}
            decision={deciding}
            onOpenChange={(next) => {
              if (!next) {
                setDeciding(null);
              }
            }}
          />
        )}

      {count &&
        deciding === "submit" && (
          <SubmitCountDialog
            count={count}
            onOpenChange={(next) => {
              if (!next) {
                setDeciding(null);
              }
            }}
          />
        )}

      {count &&
        dialog === "add" && (
          <AddCountLineSheet
            count={count}
            onOpenChange={(next) => {
              if (!next) {
                setDialog(null);
              }
            }}
          />
        )}
    </>
  );
}

/*
 * Send for approval (APR §4): every line must
 * be counted (COUNT_LINES_NOT_COUNTED); the
 * warehouse stays frozen until it's posted or
 * cancelled.
 */
function SubmitCountDialog({
  count,
  onOpenChange,
}: {
  count: Count;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const submit =
    useSubmitForApproval(
      "inv_stock_count",
      count.id,
    );

  const missing =
    count.linesTotal - count.linesCounted;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("counts.actions.submit.title", { number: isolate(count.number) })}
      description={t("counts.actions.submit.description")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("counts.actions.submit.confirm")}
      confirmLoadingLabel={t("common.saving")}
      confirmDisabled={missing > 0}
      onConfirm={async () => {
        await submit.mutateAsync();
        toast.success(t("counts.actions.submit.success", { number: isolate(count.number) }));
      }}
      onConfirmError={(error) => {
        const lines =
          notCountedFromError(error);

        if (lines) {
          toast.error(t("counts.actions.approve.notCounted", { count: lines }));

          return;
        }

        const mapped =
          mapServerError(error);

        toast.error(tErrors(mapped.alert?.messageKey ?? "server.GENERIC", mapped.alert?.values));
      }}
    >
      {missing > 0 && (
        <InfoBanner
          tone="warning"
          title={t("counts.actions.approve.notCounted", { count: missing })}
        />
      )}
    </ConfirmDialog>
  );
}

function StatusNotice({
  count,
  locale,
}: {
  count: Count;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (count.status === "open" && count.rejectionReason) {
    return (
      <InfoBanner
        tone="danger"
        icon={<Undo2 />}
        title={t("counts.sheet.rejectedTitle")}
        description={t("counts.sheet.rejectedDescription", {
          reason: count.rejectionReason,
        })}
      />
    );
  }

  if (count.status === "pending_approval") {
    const step =
      currentStep(count.approval);

    return (
      <InfoBanner
        tone="warning"
        icon={<Hourglass />}
        title={t("counts.sheet.pendingTitle")}
        description={
          step
            ? t("counts.sheet.pendingStep", {
                n: step.levelNo,
                total: step.totalLevels,
                name: step.name ?? "—",
              })
            : undefined
        }
      />
    );
  }

  if (count.status === "open" && count.frozeWarehouse) {
    return (
      <InfoBanner
        tone="info"
        icon={<Snowflake />}
        title={t("counts.sheet.frozenTitle", {
          warehouse:
            count.warehouseName,
        })}
        description={t(
          "counts.sheet.frozenDescription",
        )}
      />
    );
  }

  if (count.status === "open" && count.type === "spot") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<ClipboardList />}
        title={t("counts.sheet.spotTitle")}
        description={t(
          "counts.sheet.spotDescription",
        )}
      />
    );
  }

  if (count.status === "posted") {
    return (
      <InfoBanner
        tone="success"
        icon={<CircleCheck />}
        title={t("counts.sheet.postedTitle", {
          date: count.postedAt
            ? formatDateTime(
                count.postedAt,
                locale,
              )
            : "—",
        })}
        description={t(
          "counts.sheet.postedDescription",
        )}
        action={
          <Link
            to={`/inventory/ledger?warehouse=${count.warehouseId}&from=${(count.postedAt ?? count.createdAt).slice(0, 10)}&to=${(count.postedAt ?? count.createdAt).slice(0, 10)}`}
            className="type-body-sm font-semibold text-brand-primary hover:underline"
          >
            {t("counts.sheet.toMovements")}
          </Link>
        }
      />
    );
  }

  if (count.status === "reversed") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<Undo2 />}
        title={t("counts.sheet.reversedTitle", {
          date: count.reversedAt
            ? formatDateTime(
                count.reversedAt,
                locale,
              )
            : "—",
        })}
        description={
          count.reverseReason
            ? t("counts.sheet.reversedReason", {
                reason: count.reverseReason,
              })
            : undefined
        }
      />
    );
  }

  if (count.status === "cancelled") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<CircleX />}
        title={t("counts.sheet.cancelledTitle", {
          date: count.cancelledAt
            ? formatDateTime(
                count.cancelledAt,
                locale,
              )
            : "—",
        })}
        description={
          count.cancelReason ??
          undefined
        }
      />
    );
  }

  return null;
}

/*
 *  Rice · B-0007 · exp 12 Oct     book 48 kg
 *  [ 47      ]  kg                 −1 kg
 */
function LineRow({
  line,
  count,
  edits,
  invalid,
  editable,
  revealBook,
  onChange,
}: {
  line: CountLine;
  count: Count;
  edits: CountEdits;
  invalid: boolean;
  editable: boolean;
  revealBook: boolean;
  onChange: (value: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const money =
    useMoney();

  const counted =
    effectiveCounted(
      line,
      edits,
    );

  const variance =
    lineVariance(
      line.expectedQty,
      counted,
    );

  const tone =
    varianceTone(variance);

  const unit =
    lookups.unitShort(
      line.baseUomId,
    );

  const inputId =
    `count-line-${line.id}`;

  const typed =
    line.id in edits;

  return (
    <li
      className={`
        grid
        gap-3
        px-4
        py-3
        sm:grid-cols-[minmax(0,1fr)_auto]
        sm:items-center
        ${
          invalid
            ? "bg-danger/10"
            : typed
              ? "bg-brand-soft/40"
              : ""
        }
      `}
    >
      <div className="min-w-0 space-y-1">
        <label
          htmlFor={inputId}
          className="block truncate font-semibold text-fg"
        >
          {line.itemName}
        </label>
        <p className="flex flex-wrap gap-x-3 gap-y-1 type-caption text-fg-secondary">
          {line.batchNo && (
            <span>
              {t("vouchers.detail.batch")}{" "}
              <span
                dir="ltr"
                className="font-mono"
              >
                {line.batchNo}
              </span>
            </span>
          )}
          {line.expiryDate && (
            <span>
              {t("movements.batch.expires", {
                date: formatDay(
                  line.expiryDate,
                  lookups.locale,
                ),
              })}
            </span>
          )}
          {revealBook && (
            <span>
              {t("counts.sheet.book", {
                qty: lookups.qtyWithUnit(
                  line.expectedQty,
                  line.baseUomId,
                ),
              })}
            </span>
          )}
          {Number(line.expectedQty) === 0 && (
            <span className="font-medium text-success">
              {t("counts.sheet.found")}
            </span>
          )}
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {editable ? (
          <div className="flex items-center gap-1.5">
            <Input
              id={inputId}
              inputMode="decimal"
              autoComplete="off"
              dir="ltr"
              placeholder="—"
              aria-label={t("counts.sheet.countedFor", {
                item: line.itemName,
              })}
              isInvalid={invalid}
              value={
                typed
                  ? (edits[line.id] ?? "")
                  : (line.countedQty !== null
                      ? String(
                          Number(
                            line.countedQty,
                          ),
                        )
                      : "")
              }
              onChange={(event) =>
                onChange(
                  event.target.value,
                )
              }
              className="w-28 text-end font-semibold tabular-nums"
            />
            <span className="w-10 type-caption text-fg-secondary">
              {unit}
            </span>
          </div>
        ) : (
          <span className="font-bold tabular-nums text-fg">
            {counted === null
              ? "—"
              : lookups.qtyWithUnit(
                  counted,
                  line.baseUomId,
                )}
          </span>
        )}

        {revealBook && (
          <div className="flex min-w-28 justify-end">
            {variance !== null && tone ? (
              <VarianceChip
                variance={variance}
                tone={tone}
                unit={unit}
                locale={lookups.locale}
              />
            ) : (
              editable && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    onChange(
                      String(
                        Number(
                          line.expectedQty,
                        ),
                      ),
                    )
                  }
                >
                  {t("counts.sheet.sameAsBook")}
                </Button>
              )
            )}
          </div>
        )}

        {count.status === "posted" &&
          line.varianceValue &&
          Number(line.varianceValue) !== 0 && (
            <span
              className={`type-caption tabular-nums ${
                Number(line.varianceValue) < 0
                  ? "text-danger"
                  : "text-success"
              }`}
            >
              {money.format(
                line.varianceValue,
              )}
            </span>
          )}

        {!editable &&
          line.countedQty === null &&
          count.status === "open" && (
            <span className="type-caption text-fg-muted">
              {t("counts.sheet.notCountedYet")}
            </span>
          )}
      </div>
    </li>
  );
}
