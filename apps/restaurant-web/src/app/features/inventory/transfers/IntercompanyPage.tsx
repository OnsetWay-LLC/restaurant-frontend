import {
  useState,
} from "react";

import {
  CheckCheck,
  Coins,
  Scale,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  Button,
  ConfirmDialog,
  DataTable,
  FormField,
  SegmentedControl,
  Select,
  StatTile,
  StatusBadge,
  Textarea,
  toast,
  type DataTableColumnDef,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useMoney,
} from "../../../lib/money";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  isolate,
} from "../inventory-format";

import {
  TRF,
} from "../inventory-permissions";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  BackToTransfers,
} from "./components/BackToTransfers";

import {
  TransferRoute,
} from "./components/transfer-badges";

import {
  totalOpenDue,
} from "./transfer-admin-logic";

import {
  useIntercompany,
  useSettleIntercompany,
} from "./transfer-admin.queries";

import type {
  IntercompanyItem,
  IntercompanyStatus,
} from "./transfer-admin.types";

/*
 * ==========================================
 * DUE-TO / DUE-FROM — /inventory/transfers/intercompany
 * ==========================================
 *
 * GET  /transfers/intercompany?status=&branch_id=  trf.intercompany.view
 * POST /transfers/intercompany/:id/settle          trf.intercompany.settle
 *
 * What each branch owes another for goods
 * sent: due from = the sending branch (is
 * owed), due to = the receiving branch
 * (owes). Open totals per pair on top.
 * A subsidiary ledger: the journal still
 * posts at cost (the markup posting is
 * deferred).
 */
export function IntercompanyPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const money =
    useMoney();

  const showError =
    useErrorToast();

  const lookups =
    useInventoryLookups({
      withItems: false,
      withUnits: false,
    });

  const {
    branches,
  } =
    useBranchContext();

  const canSettle =
    useCan(TRF.intercompanySettle);

  const list =
    useListUrlState([
      "status",
      "branch",
    ]);

  const status: IntercompanyStatus =
    list.filters.status === "settled"
      ? "settled"
      : "open";

  const query =
    useIntercompany({
      status,
      branchId:
        list.filters.branch ??
        undefined,
    });

  const settle =
    useSettleIntercompany();

  const [
    settling,
    setSettling,
  ] =
    useState<IntercompanyItem | null>(null);

  const [
    note,
    setNote,
  ] =
    useState("");

  const rows =
    query.data?.items ?? [];

  const balances =
    query.data?.balances ?? [];

  const branchLabel =
    (id: string | null, name: string | null) =>
      name ?? lookups.branchName(id);

  const amount =
    (value: string | null) =>
      value === null
        ? "—"
        : money.format(value);

  const columns: DataTableColumnDef<IntercompanyItem>[] =
    [
      {
        id: "transfer",
        header: t("transfers.columns.number"),
        cell: ({ row }) =>
          row.original.transferId ? (
            <Link
              to={`/inventory/transfers/${row.original.transferId}`}
              dir="ltr"
              className="font-mono font-semibold text-fg hover:text-brand-primary"
            >
              {row.original.transferNumber}
            </Link>
          ) : (
            <span
              dir="ltr"
              className="font-mono font-semibold text-fg"
            >
              {row.original.transferNumber}
            </span>
          ),
      },
      {
        id: "route",
        header: t("intercompany.route"),
        cell: ({ row }) => (
          <TransferRoute
            from={branchLabel(row.original.dueFromBranchId, row.original.dueFromBranchName)}
            to={branchLabel(row.original.dueToBranchId, row.original.dueToBranchName)}
            className="type-body-sm text-fg"
          />
        ),
      },
      {
        id: "method",
        header: t("transferPricing.method"),
        cell: ({ row }) => (
          <span className="type-body-sm text-fg-secondary">
            {row.original.method === "markup_percent"
              ? t("transferPricing.markupValue", {
                  percent: Number(row.original.markupPercent ?? 0),
                })
              : t("transferPricing.methods.actual_cost.title")}
          </span>
        ),
      },
      {
        id: "value",
        header: t("intercompany.transferValue"),
        cell: ({ row }) => (
          <span className="type-body-sm tabular-nums text-fg">
            {amount(row.original.transferValue)}
          </span>
        ),
      },
      {
        id: "deductions",
        header: t("intercompany.deductions"),
        cell: ({ row }) => (
          <div className="type-caption tabular-nums text-fg-secondary">
            <p>
              {t("intercompany.returned", {
                amount: isolate(amount(row.original.returnedValue)),
              })}
            </p>
            <p>
              {t("intercompany.writtenOff", {
                amount: isolate(amount(row.original.writtenOffBorneBySource)),
              })}
            </p>
          </div>
        ),
      },
      {
        id: "net",
        header: t("intercompany.netDue"),
        cell: ({ row }) => (
          <span className="type-body-sm font-semibold tabular-nums text-fg">
            {amount(row.original.netDue)}
          </span>
        ),
      },
      {
        id: "status",
        header: t("intercompany.status"),
        cell: ({ row }) =>
          row.original.status === "settled" ? (
            <div className="space-y-0.5">
              <StatusBadge status="success">
                {t("intercompany.statuses.settled")}
              </StatusBadge>
              {row.original.settledAt && (
                <p className="type-caption text-fg-muted">
                  {formatDateTime(row.original.settledAt, locale)}
                </p>
              )}
            </div>
          ) : canSettle ? (
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setNote("");
                setSettling(row.original);
              }}
            >
              <CheckCheck
                aria-hidden="true"
                className="size-4"
              />
              {t("intercompany.settle")}
            </Button>
          ) : (
            <StatusBadge status="pending">
              {t("intercompany.statuses.open")}
            </StatusBadge>
          ),
      },
    ];

  return (
    <div className="space-y-5">
      <BackToTransfers />

      <ListPageTemplate
        title={t("intercompany.title")}
        description={t(
          "intercompany.description",
        )}
        total={
          query.data
            ? rows.length
            : undefined
        }
        summary={
          <div className="space-y-3">
            <div className="flex flex-wrap items-end gap-3">
              <SegmentedControl
                aria-label={t("intercompany.status")}
                dir={i18n.dir()}
                size="sm"
                value={status}
                onValueChange={(value) =>
                  list.setFilter(
                    "status",
                    value === "settled"
                      ? "settled"
                      : null,
                  )
                }
                options={[
                  {
                    value: "open",
                    label: t("intercompany.statuses.open"),
                  },
                  {
                    value: "settled",
                    label: t("intercompany.statuses.settled"),
                  },
                ]}
              />
              {branches.length > 1 && (
                <FormField
                  id="intercompany-branch"
                  label={t("transfers.filters.branch")}
                  className="min-w-48 gap-1"
                >
                  <Select
                    aria-label={t(
                      "transfers.filters.branch",
                    )}
                    dir={i18n.dir()}
                    value={
                      list.filters.branch ??
                      "all"
                    }
                    onValueChange={(value) =>
                      list.setFilter(
                        "branch",
                        value === "all"
                          ? null
                          : value,
                      )
                    }
                    options={[
                      {
                        value: "all",
                        label: t(
                          "transfers.filters.allBranches",
                        ),
                      },
                      ...branches.map(
                        (branch) => ({
                          value: branch.id,
                          label: branch.name,
                        }),
                      ),
                    ]}
                  />
                </FormField>
              )}
            </div>
            {balances.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <StatTile
                  icon={<Coins />}
                  label={t("intercompany.totalOpen")}
                  value={`${money.format(totalOpenDue(balances))} ${money.currency ?? ""}`}
                />
                {balances.map(
                  (balance) => (
                    <StatTile
                      key={balance.key}
                      icon={<Scale />}
                      label={
                        <TransferRoute
                          from={branchLabel(balance.dueFromBranchId, balance.dueFromBranchName ?? null)}
                          to={branchLabel(balance.dueToBranchId, balance.dueToBranchName ?? null)}
                        />
                      }
                      value={money.format(balance.netDue)}
                    />
                  ),
                )}
              </div>
            )}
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
          list.filters.branch ||
            list.filters.status,
        )}
        onClearFilters={() => {
          list.clearAll();
        }}
        isEmpty={
          rows.length === 0
        }
        empty={{
          icon: (
            <Coins
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("intercompany.empty.title"),
          description: t(
            "intercompany.empty.description",
          ),
        }}
      >
        <div className="hidden md:block">
          <DataTable
            data={rows}
            columns={columns}
            enableSorting={false}
            className="rounded-none border-0"
          />
        </div>

        <ul className="divide-y divide-table-divider md:hidden">
          {rows.map(
            (row) => (
              <li
                key={row.id}
                className="space-y-1.5 px-4 py-3"
              >
                <div className="flex items-center justify-between gap-3">
                  <span
                    dir="ltr"
                    className="font-mono font-semibold text-fg"
                  >
                    {row.transferNumber}
                  </span>
                  <span className="type-body-sm font-semibold tabular-nums text-fg">
                    {amount(row.netDue)}
                  </span>
                </div>
                <TransferRoute
                  from={branchLabel(row.dueFromBranchId, row.dueFromBranchName)}
                  to={branchLabel(row.dueToBranchId, row.dueToBranchName)}
                  className="type-caption text-fg-secondary"
                />
                {row.status === "open" && canSettle ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setNote("");
                      setSettling(row);
                    }}
                  >
                    {t("intercompany.settle")}
                  </Button>
                ) : (
                  <StatusBadge
                    status={
                      row.status === "settled"
                        ? "success"
                        : "pending"
                    }
                  >
                    {t(`intercompany.statuses.${row.status}`)}
                  </StatusBadge>
                )}
              </li>
            ),
          )}
        </ul>
      </ListPageTemplate>

      {settling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setSettling(null);
            }
          }}
          title={t("intercompany.settleTitle", {
            number: isolate(settling.transferNumber),
          })}
          description={t("intercompany.settleDescription", {
            amount: isolate(amount(settling.netDue)),
          })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("intercompany.settleConfirm")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await settle.mutateAsync({
              id: settling.id,
              note:
                note.trim() ||
                undefined,
            });

            toast.success(
              t("intercompany.settled"),
            );
          }}
          onConfirmError={showError}
        >
          <FormField
            id="settle-note"
            label={`${t("intercompany.note")} (${t("common.optional")})`}
          >
            <Textarea
              id="settle-note"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(event) =>
                setNote(
                  event.target.value,
                )
              }
            />
          </FormField>
        </ConfirmDialog>
      )}
    </div>
  );
}
