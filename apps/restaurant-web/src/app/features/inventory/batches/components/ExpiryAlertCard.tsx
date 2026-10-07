import {
  ArrowRight,
  CalendarClock,
  CircleCheck,
  CircleSlash,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Skeleton,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../../branch/branch.types";

import {
  ExpiryText,
} from "../../components/inventory-badges";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  useBatches,
} from "../batches.queries";

const SHOWN = 4;

/*
 * ==========================================
 * HOME — EXPIRING SOON
 * ==========================================
 *
 * The contract's suggested widget (Batches
 * v1.2 §5): GET /inventory/batches
 * ?status=near_expiry (the next few, soonest
 * first) and ?status=expired (how many are
 * waiting to be wasted). Shown only with
 * inv.batch.view (the caller checks); the
 * header's branch narrows it.
 *
 *  ⏰ Expiring soon                   See all →
 *     3 within 30 days · 1 expired
 *     Rice  A-001     in 4 days       5 kg
 *     Milk  M-17      in 9 days      12 L
 */
export function ExpiryAlertCard() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    selectedBranchId,
  } =
    useBranchContext();

  const branchId =
    selectedBranchId &&
    selectedBranchId !== ALL_BRANCHES
      ? selectedBranchId
      : undefined;

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const near =
    useBatches({
      page: 1,
      limit: SHOWN,
      status: "near_expiry",
      branchId,
    });

  const expired =
    useBatches({
      page: 1,
      limit: 1,
      status: "expired",
      branchId,
    });

  if (
    near.isError &&
    expired.isError
  ) {
    return null;
  }

  const loading =
    near.isPending ||
    expired.isPending;

  const nearCount =
    near.data?.total ?? 0;

  const expiredCount =
    expired.data?.total ?? 0;

  const days =
    near.data
      ?.nearExpiryAlertDays ??
    expired.data
      ?.nearExpiryAlertDays ??
    30;

  const calm =
    !loading &&
    nearCount === 0 &&
    expiredCount === 0;

  return (
    <section
      aria-labelledby="home-expiry"
      className={`
        rounded-card
        border
        bg-surface
        p-5
        shadow-sm
        dark:shadow-none
        ${
          calm
            ? "border-border"
            : "border-warning/35"
        }
      `}
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={`
              inline-flex
              size-10
              shrink-0
              items-center
              justify-center
              rounded-full
              ${
                calm
                  ? "bg-success/15 text-success"
                  : "bg-warning/15 text-warning"
              }
            `}
          >
            {calm ? (
              <CircleCheck
                aria-hidden="true"
                className="size-5"
              />
            ) : (
              <CalendarClock
                aria-hidden="true"
                className="size-5"
              />
            )}
          </span>
          <div>
            <h2
              id="home-expiry"
              className="type-body font-semibold text-fg"
            >
              {t("batches.home.title")}
            </h2>
            {loading ? (
              <Skeleton className="mt-1 h-4 w-48" />
            ) : calm ? (
              <p className="type-body-sm text-fg-secondary">
                {t("batches.home.calm", {
                  count: days,
                })}
              </p>
            ) : (
              <p className="flex flex-wrap items-center gap-x-3 gap-y-1 type-body-sm text-fg-secondary">
                <span className="font-medium text-warning">
                  {t("batches.home.near", {
                    count: nearCount,
                    days,
                  })}
                </span>
                {expiredCount > 0 && (
                  <Link
                    to="/inventory/batches?status=expired"
                    className="inline-flex items-center gap-1 rounded-sm font-medium text-danger underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <CircleSlash
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {t("batches.home.expired", {
                      count: expiredCount,
                    })}
                  </Link>
                )}
              </p>
            )}
          </div>
        </div>

        <Link
          to="/inventory/batches?status=near_expiry"
          className="inline-flex items-center gap-1.5 rounded-sm type-body-sm font-medium text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {t("batches.home.seeAll")}
          <ArrowRight
            aria-hidden="true"
            className="size-4 rtl:rotate-180"
          />
        </Link>
      </header>

      {nearCount > 0 && near.data && (
        <ul className="mt-4 divide-y divide-border rounded-input border border-border">
          {near.data.items.map(
            (row) => (
              <li key={row.key}>
                <Link
                  to={`/inventory/batches/${row.batchId}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-table-row-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-focus-ring"
                >
                  <span className="min-w-0">
                    <span className="block truncate type-body-sm font-semibold text-fg">
                      {row.itemName}
                    </span>
                    <span
                      dir="ltr"
                      className="block truncate font-mono type-caption text-fg-muted"
                    >
                      {row.batchNo}
                    </span>
                  </span>
                  <span className="flex shrink-0 items-center gap-4">
                    <ExpiryText
                      expiryDate={row.expiryDate}
                      daysToExpiry={row.daysToExpiry}
                      status={row.status}
                    />
                    <span className="w-20 text-end font-semibold tabular-nums text-fg">
                      {lookups.qtyWithUnit(
                        row.qtyOnHand,
                        row.baseUomId,
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}
