import {
  useState,
} from "react";

import {
  CircleAlert,
  CopyPlus,
  Pencil,
  RefreshCw,
  RotateCcw,
  Send,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  ConfirmDialog,
  ErrorState,
  IconButton,
  InfoBanner,
  Input,
  Skeleton,
  StatusBadge,
  buttonVariants,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  DLV,
} from "../delivery-permissions";

import {
  useProvider,
} from "../providers/providers.queries";

import {
  LIST_STATUS,
  priceDifference,
  priceListActions,
  problemRows,
} from "./catalog-logic";

import {
  useDeletePriceList,
  useGeneratePriceList,
  useNewPriceListVersion,
  usePriceList,
  usePriceRows,
  usePublishPriceList,
  useRemoveRow,
  useSetRowPrice,
} from "./catalog.queries";

import {
  ROW_KINDS,
  type GenerateSummaryDto,
  type PriceRow,
  type ProblemRow,
  type RowKind,
} from "./catalog.types";

import {
  PriceListFormSheet,
} from "./PriceListsTab";

/*
 * ==========================================
 * ONE PRICE LIST — /delivery/price-lists/:listId
 * ==========================================
 *
 * DLV v1 §6. Every row: our price, the
 * platform's, the difference in %, marked
 * when changed by hand (kept when generated
 * again), orphaned (the item went off —
 * blocks publishing until removed) or below
 * our price (publishing asks first).
 *
 * Draft → generate → adjust → publish (the
 * previous published one is archived). To
 * change a published list: a new version.
 */
const PAGE_SIZE = 50;

function PriceCell({
  row,
  editable,
  listId,
  decimals,
}: {
  row: PriceRow;
  editable: boolean;
  listId: string;
  decimals: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const save =
    useSetRowPrice(listId);

  const errorToast =
    useErrorToast();

  const [
    text,
    setText,
  ] =
    useState<string | null>(null);

  if (!editable) {
    return (
      <bdi
        dir="ltr"
        className="font-semibold text-fg"
      >
        {formatMoney(row.price, locale, decimals)}
      </bdi>
    );
  }

  const commit =
    () => {
      if (text === null) {
        return;
      }

      const value = text.trim().replace(",", ".");

      setText(null);

      if (value === "" || Number(value) === row.price || !/^-?\d+(\.\d{1,4})?$/.test(value)) {
        return;
      }

      save
        .mutateAsync({ rowId: row.id, price: Number(value) })
        .then(() => toast.success(t("priceLists.rows.saved", { name: row.name })))
        .catch(errorToast);
    };

  return (
    <span className="inline-flex items-center gap-1">
      <Input
        aria-label={t("priceLists.rows.priceFor", { name: row.name })}
        dir="ltr"
        inputMode="decimal"
        className="h-8 w-24"
        value={text ?? String(row.price)}
        disabled={save.isPending}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.currentTarget.blur();
          }

          if (event.key === "Escape") {
            setText(null);
          }
        }}
      />
      {row.isOverride && (
        <IconButton
          aria-label={t("priceLists.rows.reset", { name: row.name })}
          variant="ghost"
          size="sm"
          icon={<RotateCcw />}
          onClick={() => {
            save
              .mutateAsync({ rowId: row.id, price: null })
              .then(() => toast.success(t("priceLists.rows.resetDone", { name: row.name })))
              .catch(errorToast);
          }}
        />
      )}
    </span>
  );
}

function ProblemList({
  rows,
  currency,
}: {
  rows: ProblemRow[];
  currency: string;
}) {
  const locale =
    i18n.resolvedLanguage ?? "en";

  const decimals =
    currencyDecimals(currency);

  return (
    <ul className="max-h-48 space-y-1 overflow-y-auto rounded-card bg-surface-muted/60 p-2 type-caption">
      {rows.map((row) => (
        <li
          key={row.id}
          className="flex justify-between gap-3"
        >
          <span className="text-fg">{row.name}</span>
          <bdi
            dir="ltr"
            className="text-fg-secondary"
          >
            {formatMoney(row.basePrice, locale, decimals)} → {formatMoney(row.price, locale, decimals)}
          </bdi>
        </li>
      ))}
    </ul>
  );
}

export function PriceListPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const {
    listId = "",
  } =
    useParams();

  const navigate =
    useNavigate();

  const query =
    usePriceList(listId);

  const priceList =
    query.data;

  const provider =
    useProvider(priceList?.providerId ?? "");

  const canManage =
    useHeadOfficeCan(DLV.priceListManage);

  const canPublish =
    useHeadOfficeCan(DLV.priceListPublish);

  const list =
    useListUrlState(["kind", "flag"]);

  const kind =
    ROW_KINDS.includes(list.filters.kind as RowKind) ? (list.filters.kind as RowKind) : undefined;

  const flag =
    list.filters.flag;

  const rows =
    usePriceRows(listId, {
      kind,
      overridden: flag === "overridden" || undefined,
      orphaned: flag === "orphaned" || undefined,
      belowBase: flag === "below" || undefined,
      search: list.search,
      page: list.page,
      limit: PAGE_SIZE,
    });

  const generate =
    useGeneratePriceList();

  const publish =
    usePublishPriceList();

  const newVersion =
    useNewPriceListVersion();

  const remove =
    useDeletePriceList();

  const removeRow =
    useRemoveRow(listId);

  const errorToast =
    useErrorToast();

  const [
    summary,
    setSummary,
  ] =
    useState<GenerateSummaryDto | null>(null);

  const [
    summaryFor,
    setSummaryFor,
  ] =
    useState(listId);

  // A new version opens on this same page.
  if (summaryFor !== listId) {
    setSummaryFor(listId);
    setSummary(null);
  }

  const [
    dialog,
    setDialog,
  ] =
    useState<{ kind: "edit" } | { kind: "delete" } | { kind: "below"; rows: ProblemRow[] } | { kind: "orphaned"; rows: ProblemRow[] } | null>(null);

  if (query.isPending) {
    return <Skeleton className="h-96 w-full" />;
  }

  if (query.isError || !priceList) {
    return (
      <ErrorState
        title={t("priceLists.error")}
        onRetry={() => {
          void query.refetch();
        }}
        retryLabel={t("common.retry")}
      />
    );
  }

  const actions =
    priceListActions(priceList, { manage: canManage, publish: canPublish });

  const decimals =
    currencyDecimals(priceList.currency);

  const items =
    rows.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((rows.data?.total ?? 0) / PAGE_SIZE));

  const runPublish =
    (confirmBelowBase: boolean) =>
      publish.mutateAsync({ listId, confirmBelowBase }).then(() => {
        toast.success(t("priceLists.published", { name: priceList.name }));
        setDialog(null);
      });

  return (
    <>
      <ListPageTemplate
        title={priceList.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge status={LIST_STATUS[priceList.status]}>{t(`priceLists.status.${priceList.status}`)}</StatusBadge>
            <Badge variant="neutral">{t("priceLists.version", { n: priceList.version })}</Badge>
            <span>
              {priceList.providerName} · {priceList.branchName ?? t("priceLists.general")} · <bdi dir="ltr">{priceList.currency}</bdi>
            </span>
            <Link
              to={`/delivery/providers/${priceList.providerId}?tab=priceLists`}
              className="text-brand-primary underline-offset-2 hover:underline"
            >
              {t("priceLists.backToProvider")}
            </Link>
          </span>
        }
        total={rows.data?.total}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            {actions.edit && (
              <Button
                variant="outline"
                onClick={() => setDialog({ kind: "edit" })}
              >
                <Pencil className="size-4" />
                {t("common.edit")}
              </Button>
            )}
            {actions.generate && (
              <Button
                variant="outline"
                disabled={generate.isPending}
                onClick={() => {
                  generate
                    .mutateAsync(listId)
                    .then((result) => {
                      setSummary(result.summary);
                      toast.success(t("priceLists.generated"));
                    })
                    .catch(errorToast);
                }}
              >
                <RefreshCw className={`size-4 ${generate.isPending ? "animate-spin" : ""}`} />
                {priceList.generatedAt ? t("priceLists.regenerate") : t("priceLists.generate")}
              </Button>
            )}
            {actions.publish && (
              <Button
                disabled={publish.isPending}
                onClick={() => {
                  runPublish(false).catch((error: unknown) => {
                    const code = mapServerError(error).alert?.messageKey;

                    if (code === "server.DLV_PRICE_BELOW_BASE") {
                      setDialog({ kind: "below", rows: problemRows(error) });
                    } else if (code === "server.DLV_PRICE_LIST_ORPHANED") {
                      setDialog({ kind: "orphaned", rows: problemRows(error) });
                    } else {
                      errorToast(error);
                    }
                  });
                }}
              >
                <Send className="size-4" />
                {t("priceLists.publish")}
              </Button>
            )}
            {actions.newVersion && (
              <Button
                disabled={newVersion.isPending}
                onClick={() => {
                  newVersion
                    .mutateAsync(listId)
                    .then((draft) => {
                      toast.success(t("priceLists.newVersionDone", { n: draft.version }));
                      navigate(`/delivery/price-lists/${draft.id}`);
                    })
                    .catch(errorToast);
                }}
              >
                <CopyPlus className="size-4" />
                {t("priceLists.newVersion")}
              </Button>
            )}
            {actions.remove && (
              <Button
                variant="ghost"
                onClick={() => setDialog({ kind: "delete" })}
              >
                <Trash2 className="size-4" />
                {t("priceLists.delete")}
              </Button>
            )}
          </div>
        }
        summary={
          <div className="space-y-3">
            {summary && priceList.status === "draft" && (
              <InfoBanner
                tone={summary.missing_price.length || summary.orphaned ? "warning" : "success"}
                icon={summary.missing_price.length || summary.orphaned ? <TriangleAlert /> : <RefreshCw />}
                title={t("priceLists.summary.title", { items: summary.items, combos: summary.combos, modifiers: summary.modifiers })}
                description={
                  <ul className="mt-1 list-disc space-y-0.5 ps-5">
                    {summary.overrides_kept > 0 && <li>{t("priceLists.summary.kept", { count: summary.overrides_kept })}</li>}
                    {summary.open_price_skipped > 0 && <li>{t("priceLists.summary.openPrice", { count: summary.open_price_skipped })}</li>}
                    {summary.orphaned > 0 && <li>{t("priceLists.summary.orphaned", { count: summary.orphaned })}</li>}
                    {summary.missing_price.length > 0 && <li>{t("priceLists.summary.missing", { list: new Intl.ListFormat(locale, { type: "unit" }).format(summary.missing_price.map((entry) => entry.name)) })}</li>}
                    {summary.modifiers_skipped_currency && <li>{t("priceLists.summary.modifiersSkipped")}</li>}
                  </ul>
                }
              />
            )}
            {priceList.status === "published" && (
              <p className="type-caption text-fg-muted">{t("priceLists.publishedHint")}</p>
            )}
          </div>
        }
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: t("priceLists.rows.search"),
        }}
        filters={
          <div className="space-y-2">
            <div
              role="group"
              aria-label={t("priceLists.rows.kind")}
              className="flex flex-wrap gap-2"
            >
              <ChoiceChip
                selected={!kind}
                onClick={() => list.setFilter("kind", null)}
              >
                {t("priceLists.rows.allKinds")}
              </ChoiceChip>
              {ROW_KINDS.map((value) => (
                <ChoiceChip
                  key={value}
                  selected={kind === value}
                  onClick={() => list.setFilter("kind", kind === value ? null : value)}
                >
                  {t(`priceLists.rows.kinds.${value}`)}
                </ChoiceChip>
              ))}
            </div>
            <div
              role="group"
              aria-label={t("priceLists.rows.show")}
              className="flex flex-wrap gap-2"
            >
              {(["overridden", "below", "orphaned"] as const).map((value) => (
                <ChoiceChip
                  key={value}
                  selected={flag === value}
                  onClick={() => list.setFilter("flag", flag === value ? null : value)}
                >
                  {t(`priceLists.rows.flags.${value}`)}
                </ChoiceChip>
              ))}
            </div>
          </div>
        }
        status={rows.isPending ? "loading" : rows.isError ? "error" : "ready"}
        error={rows.error}
        onRetry={() => {
          void rows.refetch();
        }}
        isFiltered={Boolean(kind || flag || list.search)}
        onClearFilters={list.clearAll}
        isEmpty={items.length === 0}
        empty={{
          icon: <RefreshCw className="size-6" />,
          title: priceList.generatedAt ? t("priceLists.rows.empty") : t("priceLists.needsGenerate"),
          description: priceList.generatedAt ? t("priceLists.rows.emptyHint") : t("priceLists.needsGenerateHint"),
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] type-body-sm">
            <thead>
              <tr className="border-b border-border type-caption text-fg-muted">
                <th className="px-4 py-2 text-start font-medium">{t("priceLists.rows.name")}</th>
                <th className="px-4 py-2 text-end font-medium">{t("priceLists.rows.ours")}</th>
                <th className="px-4 py-2 text-end font-medium">{t("priceLists.rows.platform")}</th>
                <th className="px-4 py-2 text-end font-medium">{t("priceLists.rows.difference")}</th>
                <th className="px-4 py-2 text-start font-medium">
                  <span className="sr-only">{t("priceLists.rows.marks")}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-table-divider">
              {items.map((row) => {
                const difference = priceDifference(row);

                return (
                  <tr
                    key={row.id}
                    className={row.isOrphaned ? "bg-danger/5" : row.belowBase ? "bg-warning/5" : ""}
                  >
                    <td className="px-4 py-2">
                      <p className="font-medium text-fg">{row.name}</p>
                      <p className="type-caption text-fg-muted">
                        {t(`priceLists.rows.kinds.${row.kind}`)}
                        {row.groupName && ` · ${row.groupName}`}
                      </p>
                    </td>
                    <td className="px-4 py-2 text-end">
                      <bdi
                        dir="ltr"
                        className="text-fg-secondary"
                      >
                        {formatMoney(row.basePrice, locale, decimals)}
                      </bdi>
                    </td>
                    <td className="px-4 py-2 text-end">
                      <PriceCell
                        row={row}
                        editable={actions.editRows}
                        listId={listId}
                        decimals={decimals}
                      />
                    </td>
                    <td className="px-4 py-2 text-end">
                      {difference === null ? (
                        <span className="text-fg-muted">—</span>
                      ) : (
                        <bdi
                          dir="ltr"
                          className={difference < 0 ? "font-semibold text-danger" : "text-fg-secondary"}
                        >
                          {new Intl.NumberFormat(locale, { maximumFractionDigits: 1, signDisplay: "exceptZero" }).format(difference)}%
                        </bdi>
                      )}
                    </td>
                    <td className="px-4 py-2">
                      <span className="flex flex-wrap items-center gap-1">
                        {row.isOverride && <Badge variant="info">{t("priceLists.rows.flags.overridden")}</Badge>}
                        {row.belowBase && <Badge variant="warning">{t("priceLists.rows.flags.below")}</Badge>}
                        {row.isOrphaned && <Badge variant="danger">{t("priceLists.rows.flags.orphaned")}</Badge>}
                        {actions.editRows && (
                          <IconButton
                            aria-label={t("priceLists.rows.remove", { name: row.name })}
                            variant="ghost"
                            size="sm"
                            icon={<Trash2 />}
                            onClick={() => {
                              removeRow
                                .mutateAsync(row.id)
                                .then(() => {
                                  if (row.isOrphaned) {
                                    setSummary((current) => current && { ...current, orphaned: Math.max(0, current.orphaned - 1) });
                                  }

                                  toast.success(t("priceLists.rows.removed", { name: row.name }));
                                })
                                .catch(errorToast);
                            }}
                          />
                        )}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </ListPageTemplate>

      {dialog?.kind === "edit" && provider.data && (
        <PriceListFormSheet
          provider={provider.data}
          list={priceList}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}

      {dialog?.kind === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("priceLists.deleteTitle", { name: priceList.name })}
          description={t("priceLists.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("priceLists.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(listId);
            toast.success(t("priceLists.deleted", { name: priceList.name }));
            navigate(`/delivery/providers/${priceList.providerId}?tab=priceLists`);
          }}
          onConfirmError={errorToast}
        />
      )}

      {dialog?.kind === "below" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("priceLists.belowTitle", { count: dialog.rows.length })}
          description={t("priceLists.belowDescription")}
          cancelLabel={t("priceLists.reviewFirst")}
          confirmLabel={t("priceLists.publishAnyway")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={() => runPublish(true)}
          onConfirmError={errorToast}
        >
          <ProblemList
            rows={dialog.rows}
            currency={priceList.currency}
          />
        </ConfirmDialog>
      )}

      {dialog?.kind === "orphaned" && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t("priceLists.orphanedTitle", { count: dialog.rows.length })}
          description={t("priceLists.orphanedDescription")}
          cancelLabel={t("common.close")}
          confirmLabel={t("priceLists.showOrphaned")}
          confirmVariant="primary"
          onConfirm={async () => {
            list.setFilter("flag", "orphaned");
          }}
        >
          <ProblemList
            rows={dialog.rows}
            currency={priceList.currency}
          />
          <InfoBanner
            className="mt-2"
            tone="danger"
            icon={<CircleAlert />}
            title={t("priceLists.orphanedHint")}
          />
        </ConfirmDialog>
      )}

      {priceList.status === "archived" && (
        <p className="mt-3 type-caption text-fg-muted">
          {t("priceLists.archivedHint")}{" "}
          <Link
            to={`/delivery/providers/${priceList.providerId}?tab=priceLists`}
            className={buttonVariants({ size: "sm", variant: "ghost" })}
          >
            {t("priceLists.backToProvider")}
          </Link>
        </p>
      )}
    </>
  );
}
