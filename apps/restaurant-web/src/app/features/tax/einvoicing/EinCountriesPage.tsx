import {
  ChevronLeft,
  Globe2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  PageHeader,
  Skeleton,
  StatusBadge,
} from "@onsetway/ui";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  branchCountries,
  type EinCountry,
} from "./ein-settings";

import {
  useEinCountries,
} from "./ein.api";

/*
 * ==========================================
 * E-INVOICING COUNTRIES — /tax/einvoicing/countries
 * ==========================================
 *
 * EIN §2: the country of each branch decides
 * where its invoices go. Only the picked
 * branch's country is listed (all branches:
 * the countries of the user's branches). Jordan, Saudi Arabia
 * and Egypt are live; the others are ready to
 * be set up in advance but can't be turned on
 * yet.
 */
export function EinCountryStatusBadge({ country }: { country: Pick<EinCountry, "status" | "enabled"> }) {
  const { t } = useTranslation("restaurant/tax");

  if (country.enabled) return <StatusBadge status="success">{t("einSettings.state.enabled")}</StatusBadge>;
  if (country.status === "implemented") return <StatusBadge status="info">{t("einSettings.state.implemented")}</StatusBadge>;

  return <StatusBadge status="inactive">{t("einSettings.state.interfaceReady")}</StatusBadge>;
}

export function EinCountriesPage() {
  const { t } = useTranslation("restaurant/tax");
  const countryName = useCountryName();
  const query = useEinCountries();
  const { branches, selectedBranchId } = useBranchContext();

  /*
   * Only the country of the picked branch (or of
   * the user's branches on "all branches").
   */
  const countries = branchCountries(branches, selectedBranchId, ALL_BRANCHES);
  const rows = (query.data ?? []).filter((row) => countries.has(row.country_code.toUpperCase()));

  return (
    <section className="space-y-5">
      <PageHeader title={t("einSettings.title")} description={t("einSettings.description")} />
      {query.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-36 w-full" />)}
        </div>
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState icon={<Globe2 aria-hidden="true" className="size-6" />} title={t("einSettings.empty")} description={(query.data ?? []).length > 0 ? t("einSettings.noBranchCountry") : undefined} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map((row) => (
            <li key={row.country_code}>
              <Link
                to={`/tax/einvoicing/countries/${row.country_code}`}
                className="flex h-full flex-col gap-3 rounded-card border border-border bg-surface p-4 transition-colors hover:border-brand-primary/40 hover:bg-surface-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="type-section-title text-fg">{countryName(row.country_code)}</p>
                    <p className="truncate type-caption text-fg-muted"><bdi>{row.display_name}</bdi></p>
                  </div>
                  <ChevronLeft aria-hidden="true" className="mt-1 size-4 shrink-0 text-fg-muted ltr:rotate-180" />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <EinCountryStatusBadge country={row} />
                  {row.enabled && row.environment && <StatusBadge status={row.environment === "production" ? "active" : "warning"}>{t(`einSettings.environment.${row.environment}`)}</StatusBadge>}
                  {!row.enabled && row.configured && <StatusBadge status="pending">{t("einSettings.state.configured")}</StatusBadge>}
                </div>
                <p className="mt-auto type-body-sm text-fg-secondary">{t(`einSettings.model.${row.integration_model}`, { defaultValue: t("einSettings.model.other") })}</p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
