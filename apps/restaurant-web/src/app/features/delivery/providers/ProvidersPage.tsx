import {
  useState,
} from "react";

import {
  Plus,
  Store,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Select,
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
  DLV,
} from "../delivery-permissions";

import {
  ProviderFormSheet,
} from "./ProviderFormSheet";

import {
  useProviders,
} from "./providers.queries";

/*
 * ==========================================
 * DELIVERY COMPANIES — /delivery/providers
 * ==========================================
 *
 * DLV v1 §4: Talabat, Careem… and your own
 * fleet. Each card: kind, how orders arrive,
 * its branches and the terms in force today.
 * Opens on its own page (branches, terms,
 * keys, commissions, fees, simulator).
 *
 * Adding / changing needs the permission for
 * the whole restaurant.
 */
const PAGE_SIZE = 20;

export function ProvidersPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const navigate =
    useNavigate();

  const canManage =
    useHeadOfficeCan(DLV.providerManage);

  const list =
    useListUrlState(["status"]);

  const status =
    list.filters.status === "archived" || list.filters.status === "all" ? list.filters.status : "active";

  const query =
    useProviders({ status, search: list.search, page: list.page, limit: PAGE_SIZE });

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const rows =
    query.data?.items ?? [];

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE_SIZE));

  const addButton =
    canManage ? (
      <Button onClick={() => setCreating(true)}>
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("providers.add")}
      </Button>
    ) : undefined;

  return (
    <>
      <ListPageTemplate
        title={t("providers.title")}
        description={t("providers.description")}
        total={query.data?.total}
        primaryAction={addButton}
        search={{
          value: list.search,
          onChange: list.setSearch,
          placeholder: t("providers.searchPlaceholder"),
        }}
        filters={
          <FormField
            id="providers-status"
            label={t("drivers.show")}
            className="gap-1 sm:w-56"
          >
            <Select
              aria-label={t("drivers.show")}
              dir={i18n.dir()}
              value={status}
              onValueChange={(value) => list.setFilter("status", value === "active" ? null : value)}
              options={[
                { value: "active", label: t("providers.showActive") },
                { value: "archived", label: t("drivers.showArchived") },
                { value: "all", label: t("drivers.showAll") },
              ]}
            />
          </FormField>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.status || list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Store
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("providers.empty"),
          description: t("providers.emptyHint"),
          action: addButton,
        }}
        pagination={{
          page: Math.min(list.page, pageCount),
          pageCount,
          onPageChange: list.setPage,
        }}
      >
        <ul className="grid gap-3 p-3 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((provider) => (
            <li key={provider.id}>
              <Link
                to={`/delivery/providers/${provider.id}`}
                className={`block h-full space-y-2 rounded-card border border-border bg-surface p-4 transition-colors hover:border-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${provider.archived ? "opacity-70" : ""}`}
              >
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{provider.name}</span>
                  <bdi
                    dir="ltr"
                    className="rounded bg-surface-muted px-1.5 py-0.5 font-mono type-caption text-fg-secondary"
                  >
                    {provider.code}
                  </bdi>
                  {provider.archived && <Badge variant="neutral">{t("drivers.archived")}</Badge>}
                </p>
                <p className="flex flex-wrap gap-1.5">
                  <Badge variant="info">{t(`providers.type.${provider.type}`)}</Badge>
                  <Badge variant="neutral">{t(`providers.integration.${provider.integration}`)}</Badge>
                </p>
                <p className="type-caption text-fg-secondary">
                  {provider.branches.length ? t("providers.branchesCount", { count: provider.branches.length }) : t("providers.noBranches")}
                </p>
                <p className="type-caption text-fg-muted">
                  {provider.currentTerms
                    ? t("providers.termsSummary", { cycle: t(`terms.cycle.${provider.currentTerms.cycle}`), collection: t(`terms.collection.${provider.currentTerms.collection}`) })
                    : t("providers.noTerms")}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {creating && (
        <ProviderFormSheet
          provider={null}
          onOpenChange={setCreating}
          onSaved={(provider) => navigate(`/delivery/providers/${provider.id}`)}
        />
      )}
    </>
  );
}
