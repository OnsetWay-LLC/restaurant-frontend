import {
  useState,
  type ReactNode,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  ExternalLink,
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
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
} from "@onsetway/ui";

import {
  INV,
} from "../../inventory-permissions";

import {
  SupplyLinkFormSheet,
} from "../../supply-links/components/SupplyLinkFormSheet";

import {
  SupplyLinkRow,
} from "../../supply-links/components/SupplyLinkRow";

import {
  useSupplyLinkMode,
  useSupplyLinks,
} from "../../supply-links/supply-links.queries";

import type {
  SupplyLink,
} from "../../supply-links/supply-links.types";

import type {
  Warehouse,
} from "../warehouses.types";

/*
 * ==========================================
 * SUPPLY LINKS TAB (one warehouse)
 * ==========================================
 *
 * GET /inventory/warehouse-supply-links
 * ?warehouse_id= (after-test contract §D):
 * links where this warehouse sends or
 * receives — the same rows as the Supply
 * links page, which manages them all.
 */
export function SupplyLinksTab({
  warehouse,
}: {
  warehouse: Warehouse;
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
    useSupplyLinks({
      warehouseId: warehouse.id,
    });

  const modeQuery =
    useSupplyLinkMode();

  const [
    addOpen,
    setAddOpen,
  ] =
    useState(false);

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
        {t("supplyLinks.add")}
      </Button>
    </Can>
  );

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="grid gap-3"
      >
        {[0, 1, 2].map(
          (index) => (
            <Skeleton
              key={index}
              className="h-16 rounded-card"
            />
          ),
        )}
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={tCommon("composite.errorTitle")}
        description={tCommon("composite.errorDescription")}
        retryLabel={tCommon("composite.retry")}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const links =
    query.data ?? [];

  const receives =
    links
      .filter((link) => link.target.id === warehouse.id)
      .sort((a, b) => a.priority - b.priority);

  const sends =
    links
      .filter((link) => link.source.id === warehouse.id)
      .sort((a, b) => a.priority - b.priority);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl type-body-sm text-fg-secondary">
          {t("supplyLinks.tabIntro")}{" "}
          <Link
            to="/inventory/supply-links"
            className="inline-flex items-center gap-1 font-semibold text-brand-primary hover:underline"
          >
            {t("supplyLinks.openPage")}
            <ExternalLink
              aria-hidden="true"
              className="size-3.5"
            />
          </Link>
        </p>
        {addButton}
      </div>

      {links.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <Link2
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("supplyLinks.empty.warehouse.title")}
            description={t("supplyLinks.empty.warehouse.description")}
            action={addButton}
          />
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Group
            icon={<ArrowDownToLine />}
            title={t("supplyLinks.receives", {
              count: receives.length,
            })}
            empty={t("supplyLinks.receivesNone")}
            links={receives}
            warehouseId={warehouse.id}
            mode={modeQuery.data}
          />
          <Group
            icon={<ArrowUpFromLine />}
            title={t("supplyLinks.sends", {
              count: sends.length,
            })}
            empty={t("supplyLinks.sendsNone")}
            links={sends}
            warehouseId={warehouse.id}
            mode={modeQuery.data}
          />
        </div>
      )}

      {addOpen && (
        <SupplyLinkFormSheet
          presetTargetId={warehouse.id}
          onOpenChange={setAddOpen}
        />
      )}
    </div>
  );
}

function Group({
  icon,
  title,
  empty,
  links,
  warehouseId,
  mode,
}: {
  icon: ReactNode;
  title: string;
  empty: string;
  links: SupplyLink[];
  warehouseId: string;
  mode: Parameters<typeof SupplyLinkRow>[0]["mode"];
}) {
  return (
    <section className="min-w-0 space-y-3">
      <h3 className="flex items-center gap-1.5 type-body font-semibold text-fg [&_svg]:size-4 [&_svg]:text-brand-primary">
        {icon}
        {title}
      </h3>
      {links.length === 0 ? (
        <p className="rounded-card border border-dashed border-border px-4 py-5 text-center type-body-sm text-fg-muted">
          {empty}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {links.map((link) => (
            <SupplyLinkRow
              key={link.id}
              link={link}
              currentWarehouseId={warehouseId}
              mode={mode}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
