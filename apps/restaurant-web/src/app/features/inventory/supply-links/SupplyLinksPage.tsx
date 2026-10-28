import {
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Building2,
  Link2,
  MapPin,
  Plus,
  Truck,
  Warehouse as WarehouseIcon,
} from "lucide-react";

import {
  Can,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ArchivedToggle,
  Button,
  ChoiceChip,
  IconTile,
  SegmentedControl,
} from "@onsetway/ui";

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
  INV,
} from "../inventory-permissions";

import {
  SupplyLinkFormSheet,
} from "./components/SupplyLinkFormSheet";

import {
  SupplyLinkRow,
} from "./components/SupplyLinkRow";

import {
  SupplyModeCard,
} from "./components/SupplyModeCard";

import {
  groupByWarehouse,
  matchesLink,
  type WarehouseLinks,
} from "./supply-links-logic";

import {
  useSupplyLinkMode,
  useSupplyLinks,
} from "./supply-links.queries";

import type {
  SupplyLinkMode,
} from "./supply-links.types";

/*
 * ==========================================
 * SUPPLY LINKS — /inventory/supply-links
 * ==========================================
 *
 * "Who may send to whom" for the whole
 * restaurant (after-test contract §D):
 *
 *  ┌ How links are made: ✨ Automatic  [Automatic | Manual] ┐
 *  │ Any supplier ──▶ Main ──▶ Branches                     │
 *  └────────────────────────────────────────────────────────┘
 *  [Between warehouses | From suppliers]  (All · Auto · Manual)  ⬚ Show switched off
 *  ┌ 🏢 Main store ─────────────────────────────────────────┐
 *  │ ⬇ Receives from   Any supplier ──▶ here   ✨ · 1   ⋯   │
 *  │ ⬆ Sends to        here ──▶ Khalda store   ✨ · 1   ⋯   │
 *  └────────────────────────────────────────────────────────┘
 *
 * One card per warehouse, main ones first.
 * Transfers and receiving screens only
 * offer what these links allow.
 */
type Kind = "warehouse" | "supplier";

type OriginFilter = "all" | "auto" | "manual";

export function SupplyLinksPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const url =
    useListUrlState([
      "kind",
      "origin",
    ]);

  const kind: Kind =
    url.filters.kind === "supplier"
      ? "supplier"
      : "warehouse";

  const origin: OriginFilter =
    url.filters.origin === "auto" || url.filters.origin === "manual"
      ? url.filters.origin
      : "all";

  const search =
    url.search;

  const [
    showOff,
    setShowOff,
  ] =
    useState(false);

  const [
    addOpen,
    setAddOpen,
  ] =
    useState(false);

  const canChangeMode =
    useHeadOfficeCan(
      INV.settingsConfigure,
    );

  const canCreate =
    useCan(
      INV.supplyLinkCreate,
    );

  const modeQuery =
    useSupplyLinkMode();

  const linksQuery =
    useSupplyLinks();

  const all =
    useMemo(
      () => linksQuery.data ?? [],
      [linksQuery.data],
    );

  const visible =
    useMemo(
      () =>
        all.filter(
          (link) =>
            link.sourceType === kind &&
            (origin === "all" || link.origin === origin) &&
            (showOff || link.isActive) &&
            matchesLink(link, search),
        ),
      [all, kind, origin, showOff, search],
    );

  const groups =
    useMemo(
      () =>
        groupByWarehouse(
          visible,
          i18n.resolvedLanguage ?? "en",
        ).filter((group) =>
          /*
           * Supplier links: show the
           * warehouses that receive them.
           */
          kind === "supplier"
            ? group.receives.length > 0
            : true,
        ),
      [visible, kind],
    );

  const count = (filter: (link: (typeof all)[number]) => boolean) =>
    all.filter((link) => link.sourceType === kind && (showOff || link.isActive) && filter(link)).length;

  const autoLinkCount =
    all.filter((link) => link.origin === "auto" && link.isActive).length;

  const offCount =
    all.filter((link) => link.sourceType === kind && !link.isActive).length;

  const addButton =
    canCreate ? (
      <Button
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
    ) : undefined;

  const filtered =
    origin !== "all" ||
    Boolean(search.trim());

  return (
    <>
      <ListPageTemplate
        title={t("supplyLinks.title")}
        description={t("supplyLinks.description")}
        total={visible.length}
        primaryAction={
          <Can permission={INV.supplyLinkCreate}>
            {addButton}
          </Can>
        }
        summary={
          <div className="space-y-4">
            <SupplyModeCard
              mode={modeQuery.data as SupplyLinkMode | undefined}
              isLoading={modeQuery.isPending}
              canChange={canChangeMode}
              autoLinkCount={autoLinkCount}
            />
            <SegmentedControl
              aria-label={t("supplyLinks.kind.label")}
              className="w-full sm:w-auto"
              dir={i18n.dir()}
              value={kind}
              onValueChange={(next) =>
                url.setFilter("kind", next === "supplier" ? "supplier" : null)
              }
              options={[
                {
                  value: "warehouse",
                  label: t("supplyLinks.kind.warehouse"),
                  icon: <WarehouseIcon />,
                  count: all.filter((link) => link.sourceType === "warehouse" && (showOff || link.isActive)).length,
                },
                {
                  value: "supplier",
                  label: t("supplyLinks.kind.supplier"),
                  icon: <Truck />,
                  count: all.filter((link) => link.sourceType === "supplier" && (showOff || link.isActive)).length,
                },
              ]}
            />
          </div>
        }
        search={{
          value: search,
          onChange: url.setSearch,
          placeholder: t("supplyLinks.search"),
        }}
        filters={
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(["all", "auto", "manual"] as const).map((value) => (
                <ChoiceChip
                  key={value}
                  selected={origin === value}
                  count={count((link) => value === "all" || link.origin === value)}
                  onClick={() =>
                    url.setFilter("origin", value === "all" ? null : value)
                  }
                >
                  {t(`supplyLinks.originFilter.${value}`)}
                </ChoiceChip>
              ))}

              <ArchivedToggle
                className="ms-1"
                checked={showOff}
                onCheckedChange={setShowOff}
                label={t("supplyLinks.showOff")}
                hint={offCount > 0 ? `(${offCount})` : undefined}
              />
            </div>
          </div>
        }
        status={
          linksQuery.isPending
            ? "loading"
            : linksQuery.isError
              ? "error"
              : "ready"
        }
        error={linksQuery.error}
        onRetry={() => {
          void linksQuery.refetch();
        }}
        isFiltered={filtered}
        onClearFilters={() =>
          url.setFilters({
            origin: null,
            search: null,
          })
        }
        isEmpty={groups.length === 0}
        empty={{
          icon: <Link2 aria-hidden="true" className="size-6" />,
          title: t(`supplyLinks.empty.${kind}.title`),
          description: t(`supplyLinks.empty.${kind}.description`),
          action: addButton,
        }}
      >
        <div className="grid grid-cols-1 gap-4 p-3 sm:p-4 xl:grid-cols-2">
          {groups.map((group) => (
            <WarehouseCard
              key={group.warehouseId}
              group={group}
              kind={kind}
              mode={modeQuery.data}
            />
          ))}
        </div>
        <p className="px-4 pb-4 type-caption text-fg-muted">
          {t("supplyLinks.openTransfersNote")}
        </p>
      </ListPageTemplate>

      {addOpen && (
        <SupplyLinkFormSheet
          onOpenChange={setAddOpen}
        />
      )}
    </>
  );
}

/*
 * One warehouse: what it receives, what it
 * sends.
 */
function WarehouseCard({
  group,
  kind,
  mode,
}: {
  group: WarehouseLinks;
  kind: Kind;
  mode: SupplyLinkMode | undefined;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const isMain =
    group.warehouseType === "parent";

  return (
    <section className="min-w-0 rounded-card border border-border bg-surface p-3 shadow-xs sm:p-4 dark:shadow-none">
      <header className="mb-4 flex items-center gap-3">
        <IconTile
          icon={isMain ? <Building2 /> : <MapPin />}
          size="md"
          shape="circle"
        />
        <div className="min-w-0">
          <h2 className="truncate type-body font-semibold text-fg">
            {group.name}
          </h2>
          <p className="truncate type-caption text-fg-secondary">
            {isMain
              ? t("supplyLinks.mainWarehouse")
              : group.branchName}
          </p>
        </div>
      </header>

      <div className="space-y-4">
        <LinkList
          icon={<ArrowDownToLine />}
          title={t("supplyLinks.receives", {
            count: group.receives.length,
          })}
          empty={t("supplyLinks.receivesNone")}
          links={group.receives}
          warehouseId={group.warehouseId}
          mode={mode}
        />

        {kind === "warehouse" && (
          <LinkList
            icon={<ArrowUpFromLine />}
            title={t("supplyLinks.sends", {
              count: group.sends.length,
            })}
            empty={t("supplyLinks.sendsNone")}
            links={group.sends}
            warehouseId={group.warehouseId}
            mode={mode}
          />
        )}
      </div>
    </section>
  );
}

function LinkList({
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
  links: WarehouseLinks["receives"];
  warehouseId: string;
  mode: SupplyLinkMode | undefined;
}) {
  return (
    <div>
      <h3 className="mb-2 flex items-center gap-1.5 type-caption font-semibold text-fg-secondary [&_svg]:size-3.5 [&_svg]:text-brand-primary">
        {icon}
        {title}
      </h3>
      {links.length === 0 ? (
        <p className="rounded-input border border-dashed border-border px-3 py-3 text-center type-caption text-fg-muted">
          {empty}
        </p>
      ) : (
        <ul className="space-y-2">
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
    </div>
  );
}
