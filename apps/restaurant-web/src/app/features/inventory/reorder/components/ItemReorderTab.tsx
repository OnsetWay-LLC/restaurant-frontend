import {
  useState,
} from "react";

import {
  BellRing,
  Building2,
  Pencil,
  Plus,
  ShoppingCart,
  Target,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  Meter,
  Skeleton,
  StatTile,
  StatusBadge,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../../../lib/use-head-office-can";

import {
  INV,
} from "../../inventory-permissions";

import type {
  Item,
} from "../../items/items.types";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  stockRatio,
} from "../reorder-logic";

import {
  useReorderPolicy,
} from "../reorder.queries";

import {
  ReorderPolicySheet,
} from "./ReorderPolicySheet";

/*
 * ==========================================
 * REORDER (item page, ?tab=reorder)
 * ==========================================
 *
 * GET /inventory/items/:id/reorder-policy
 * (inv.reorder_alert.view, v1.5 §3.4)
 *
 * - the level, the suggested order quantity
 *   and their unit; "Set level" / "Change"
 *   (inv.reorder_policy.configure, granted
 *   for the whole restaurant)
 * - one row per branch (head office = "Main
 *   warehouses"): stock there, a bar against
 *   the level, "Below level" / "OK"; a row
 *   below the level links to the alerts
 */
export function ItemReorderTab({
  item,
}: {
  item: Item;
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

  const canConfigure =
    useHeadOfficeCan(
      INV.reorderPolicyConfigure,
    );

  const canSeeAlerts =
    useCan(INV.reorderAlertView);

  const query =
    useReorderPolicy(
      item.id,
    );

  const [
    editing,
    setEditing,
  ] =
    useState(false);

  if (query.isPending) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-40 w-full" />
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={t("reorder.tab.error")}
        onRetry={() => {
          void query.refetch();
        }}
        retryLabel={t("reorder.tab.retry")}
      />
    );
  }

  const policy =
    query.data;

  const watched =
    policy.level !== null;

  const levelBase =
    Number(
      policy.levelBase ??
        0,
    );

  return (
    <div className="space-y-5">
      {!watched ? (
        <EmptyState
          icon={
            <Target
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("reorder.tab.none.title")}
          description={t(
            "reorder.tab.none.description",
          )}
          action={
            canConfigure ? (
              <Button
                onClick={() =>
                  setEditing(true)
                }
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("reorder.tab.set")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="grid flex-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
              <StatTile
                icon={<Target />}
                label={t("reorder.tab.level")}
                value={lookups.qtyWithUnit(
                  policy.level ?? 0,
                  policy.uomId ??
                    policy.baseUomId,
                )}
              />
              <StatTile
                icon={<ShoppingCart />}
                label={t("reorder.tab.qty")}
                value={
                  policy.qty
                    ? lookups.qtyWithUnit(
                        policy.qty,
                        policy.uomId ??
                          policy.baseUomId,
                      )
                    : "—"
                }
              />
              <StatTile
                icon={<BellRing />}
                label={t("reorder.tab.below")}
                value={
                  policy.branches.filter(
                    (branch) =>
                      branch.belowLevel,
                  ).length
                }
              />
            </div>
            {canConfigure && (
              <Button
                variant="outline"
                onClick={() =>
                  setEditing(true)
                }
              >
                <Pencil
                  aria-hidden="true"
                  className="size-4"
                />
                {t("reorder.tab.change")}
              </Button>
            )}
          </div>

          <section className="overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
            <header className="border-b border-border bg-surface-muted/60 px-4 py-2.5">
              <h3 className="type-label text-fg">
                {t("reorder.tab.branches")}
              </h3>
              <p className="type-caption text-fg-secondary">
                {t("reorder.tab.branchesHint")}
              </p>
            </header>
            <ul className="divide-y divide-table-divider">
              {policy.branches.map(
                (branch) => (
                  <li
                    key={
                      branch.branchId ??
                      "hq"
                    }
                    className="grid gap-2 px-4 py-3 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_auto] sm:items-center sm:gap-4"
                  >
                    <p className="flex items-center gap-2 font-semibold text-fg">
                      <Building2
                        aria-hidden="true"
                        className="size-4 shrink-0 text-fg-muted"
                      />
                      <span className="truncate">
                        {branch.branchId
                          ? (branch.branchName ??
                            lookups.branchName(
                              branch.branchId,
                            ))
                          : t("reorder.headOffice")}
                      </span>
                    </p>
                    <div className="flex items-center gap-3">
                      <Meter
                        value={
                          stockRatio(
                            branch.qtyOnHand,
                            levelBase,
                          ) * 100
                        }
                        max={100}
                        tone={
                          branch.belowLevel
                            ? Number(branch.qtyOnHand) <= 0
                              ? "danger"
                              : "warning"
                            : "success"
                        }
                        label={t("reorder.tab.meter", {
                          qty: lookups.qtyWithUnit(
                            branch.qtyOnHand,
                            policy.baseUomId,
                          ),
                        })}
                        className="flex-1"
                      />
                      <span className="shrink-0 type-body-sm font-semibold tabular-nums text-fg">
                        {lookups.qtyWithUnit(
                          branch.qtyOnHand,
                          policy.baseUomId,
                        )}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 sm:justify-end">
                      {branch.belowLevel ? (
                        <StatusBadge status="error">
                          {t("reorder.tab.belowLevel")}
                        </StatusBadge>
                      ) : (
                        <StatusBadge status="success">
                          {t("reorder.tab.ok")}
                        </StatusBadge>
                      )}
                      {branch.openAlertId &&
                        canSeeAlerts && (
                          <Link
                            to={`/inventory/reorder-alerts?item=${item.id}`}
                            className="type-caption font-semibold text-brand-primary hover:underline"
                          >
                            {t("reorder.tab.toAlert")}
                          </Link>
                        )}
                    </div>
                  </li>
                ),
              )}
            </ul>
          </section>
        </>
      )}

      {editing && (
        <ReorderPolicySheet
          item={item}
          policy={
            watched
              ? policy
              : null
          }
          onOpenChange={setEditing}
        />
      )}
    </div>
  );
}
