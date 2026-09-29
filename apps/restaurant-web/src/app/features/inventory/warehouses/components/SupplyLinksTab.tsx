import {
  useState,
} from "react";

import {
  ArrowRight,
  Link2,
  Plus,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  Can,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  IconTile,
  Skeleton,
} from "@onsetway/ui";

import {
  WAREHOUSE_TYPE_ICON,
} from "../../components/inventory-style";

import {
  INV,
} from "../../inventory-permissions";

import {
  linksOf,
} from "../warehouse-logic";

import {
  useSupplyLinks,
} from "../warehouses.queries";

import type {
  SupplyLink,
  Warehouse,
} from "../warehouses.types";

import {
  SupplyLinkSheet,
} from "./SupplyLinkSheet";

/*
 * ==========================================
 * SUPPLY LINKS TAB
 * ==========================================
 *
 * GET /inventory/warehouse-supply-links
 * (inv.warehouse_supply_link.view, §10)
 *
 * Which warehouse restocks which — e.g. the
 * central store supplies Abdoun's store.
 * Two groups for this warehouse: "Supplies"
 * and "Supplied by", each link as a flow
 * card (source → target, priority 1 first).
 *
 * The API returns every link: filtered here
 * by this warehouse (asked the Backend for a
 * ?warehouse_id filter — question 6).
 */
export function SupplyLinksTab({
  warehouse,
  warehouses,
}: {
  warehouse: Warehouse;
  warehouses: readonly Warehouse[];
}) {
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

  const query =
    useSupplyLinks(true);

  const [
    addOpen,
    setAddOpen,
  ] =
    useState(false);

  const byId =
    new Map(
      warehouses.map(
        (item) => [
          item.id,
          item,
        ],
      ),
    );

  const addButton = (
    <Can permission={INV.supplyLinkCreate}>
      <Button
        variant="outline"
        onClick={() =>
          setAddOpen(true)
        }
      >
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("links.add")}
      </Button>
    </Can>
  );

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="grid gap-3 md:grid-cols-2"
      >
        {[0, 1, 2, 3].map(
          (index) => (
            <Skeleton
              key={index}
              className="h-20 rounded-card"
            />
          ),
        )}
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={tCommon(
          "composite.errorTitle",
        )}
        description={tCommon(
          "composite.errorDescription",
        )}
        retryLabel={tCommon(
          "composite.retry",
        )}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const links =
    query.data ?? [];

  const {
    supplies,
    suppliedBy,
  } =
    linksOf(
      links,
      warehouse.id,
    );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl type-body-sm text-fg-secondary">
          {t("links.intro")}
        </p>
        {addButton}
      </div>

      {supplies.length === 0 &&
      suppliedBy.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <Link2
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("links.empty.title")}
            description={t(
              "links.empty.description",
            )}
            action={addButton}
          />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <LinkGroup
            title={t("links.suppliedBy")}
            hint={t("links.suppliedByHint", {
              name: warehouse.name,
            })}
            links={suppliedBy}
            byId={byId}
            currentId={warehouse.id}
          />
          <LinkGroup
            title={t("links.supplies")}
            hint={t("links.suppliesHint", {
              name: warehouse.name,
            })}
            links={supplies}
            byId={byId}
            currentId={warehouse.id}
          />
        </div>
      )}

      {addOpen && (
        <SupplyLinkSheet
          warehouse={warehouse}
          warehouses={warehouses}
          links={links}
          onOpenChange={setAddOpen}
        />
      )}
    </div>
  );
}

function LinkGroup({
  title,
  hint,
  links,
  byId,
  currentId,
}: {
  title: string;
  hint: string;
  links: SupplyLink[];
  byId: Map<string, Warehouse>;
  currentId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return (
    <section className="space-y-3">
      <div>
        <h3 className="type-body font-semibold text-fg">
          {title}{" "}
          <span className="type-caption font-semibold text-fg-muted">
            ({links.length})
          </span>
        </h3>
        <p className="type-caption text-fg-secondary">
          {hint}
        </p>
      </div>

      {links.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-5 text-center type-body-sm text-fg-muted">
          {t("links.none")}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {links.map(
            (link) => (
              <li
                key={link.id}
                className="
                  flex
                  items-center
                  gap-3
                  rounded-card
                  border
                  border-border
                  bg-surface
                  p-3.5
                  shadow-xs
                  dark:shadow-none
                "
              >
                <Badge
                  variant={
                    link.priority === 1
                      ? "primary"
                      : "neutral"
                  }
                  className="shrink-0 tabular-nums"
                >
                  {t("links.priority", {
                    priority:
                      link.priority,
                  })}
                </Badge>

                <FlowEnd
                  warehouse={byId.get(
                    link.sourceWarehouseId,
                  )}
                  isCurrent={
                    link.sourceWarehouseId ===
                    currentId
                  }
                />
                <ArrowRight
                  aria-hidden="true"
                  className="size-4 shrink-0 text-brand-primary rtl:rotate-180"
                />
                <FlowEnd
                  warehouse={byId.get(
                    link.targetWarehouseId,
                  )}
                  isCurrent={
                    link.targetWarehouseId ===
                    currentId
                  }
                />
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  );
}

function FlowEnd({
  warehouse,
  isCurrent,
}: {
  warehouse: Warehouse | undefined;
  isCurrent: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  if (!warehouse) {
    return (
      <span className="min-w-0 flex-1 truncate type-body-sm text-fg-muted">
        {t("common.unknownWarehouse")}
      </span>
    );
  }

  const Icon =
    WAREHOUSE_TYPE_ICON[warehouse.type];

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <IconTile
        icon={<Icon />}
        size="sm"
        shape="circle"
      />
      {isCurrent ? (
        <span className="truncate type-body-sm font-semibold text-fg">
          {warehouse.name}
        </span>
      ) : (
        <Link
          to={`/inventory/warehouses/${warehouse.id}`}
          className="truncate rounded-sm type-body-sm font-semibold text-fg transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
        >
          {warehouse.name}
        </Link>
      )}
    </div>
  );
}
