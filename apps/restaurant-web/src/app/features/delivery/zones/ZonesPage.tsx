import {
  lazy,
  Suspense,
  useState,
} from "react";

import {
  Archive,
  Circle,
  Hexagon,
  MapPin,
  MapPinned,
  Pencil,
  Plus,
  Search,
  Tags,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SectionCard,
  Select,
  Skeleton,
  buttonVariants,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  useOneBranch,
} from "../../attendance/components/use-attendance-helpers";

import {
  useBranchList,
} from "../../organization/branches/branches.queries";

import {
  DLV,
} from "../delivery-permissions";

import {
  describeTiers,
} from "../delivery-logic";

import {
  useRemoveZone,
  useResolveZone,
  useZones,
} from "../delivery.queries";

import {
  geocodePlace,
  type Place,
} from "../delivery.api";

import {
  DRC,
  useDirectSettings,
} from "../../direct/direct-common";

import type {
  ResolveResultDto,
  Zone,
  ZoneType,
} from "../delivery.types";

import {
  useMapPalette,
  zoneColor,
} from "./use-map-palette";

import {
  ZoneFormSheet,
} from "./ZoneFormSheet";

const ZoneMap = lazy(() => import("./ZoneMap"));

/*
 * ==========================================
 * DELIVERY ZONES — /delivery/zones
 * ==========================================
 *
 * DLV v1 §3, one branch at a time: its zones
 * on the map (drawn shapes, circles around
 * the branch) and as cards (fee, minimum
 * order, delivery time, priority; named
 * areas listed). "Test an address": click
 * the map (or type a neighbourhood) and see
 * which zone answers and what the fee is.
 */
const TYPE_ICON: Record<ZoneType, typeof Hexagon> = {
  polygon: Hexagon,
  radius: Circle,
  named_area: Tags,
};

function FeeSummary({
  zone,
}: {
  zone: Zone;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const money =
    (value: number | null) => (value === null ? "—" : `${formatMoney(value, locale, currencyDecimals(zone.currency))} ${zone.currency ?? ""}`.trim());

  if (zone.feeMode === "fixed") {
    return <span>{zone.baseFee ? money(zone.baseFee) : t("zones.fee.free")}</span>;
  }

  return (
    <ul className="space-y-0.5">
      {describeTiers(zone.tiers).map((row, index) => (
        <li key={index}>
          {row.to === null
            ? t("zones.fee.rowAbove", { from: money(row.from), fee: row.fee ? money(row.fee) : t("zones.fee.free") })
            : t("zones.fee.rowBelow", { to: money(row.to), fee: row.fee ? money(row.fee) : t("zones.fee.free") })}
        </li>
      ))}
    </ul>
  );
}

function ResolveResult({
  result,
}: {
  result: ResolveResultDto;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const money =
    (value: string | null) => (value === null ? "—" : `${formatMoney(value, locale, currencyDecimals(result.currency_code))} ${result.currency_code ?? ""}`.trim());

  return (
    <div className="space-y-1 rounded-card bg-surface-muted/60 p-3 type-body-sm">
      <p className="font-semibold text-fg">{t("zones.test.inZone", { name: result.zone.name })}</p>
      <p className="text-fg-secondary">
        {result.delivery_fee === null ? t("zones.test.feeNeedsAmount") : t("zones.test.fee", { fee: Number(result.delivery_fee) ? money(result.delivery_fee) : t("zones.fee.free") })}
        {result.eta_minutes ? ` · ${t("zones.test.eta", { count: result.eta_minutes })}` : ""}
      </p>
      {result.below_min_order && <p className="text-warning">{t("zones.test.belowMin", { min: money(result.min_order_amount), missing: money(result.amount_missing) })}</p>}
      {result.other_matches.length > 0 && <p className="type-caption text-fg-muted">{t("zones.test.alsoIn", { list: result.other_matches.map((zone) => zone.name).join("، ") })}</p>}
    </div>
  );
}

export function ZonesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const {
    branches,
  } =
    useBranchContext();

  const headerBranch =
    useOneBranch(null);

  // the branches load after the first render: until one is picked, follow the header's
  const [
    picked,
    setBranchId,
  ] =
    useState("");

  const branchId =
    picked || headerBranch;

  const canManage =
    useCan(DLV.zoneManage);

  const palette =
    useMapPalette();

  const zones =
    useZones(branchId);

  const branchList =
    useBranchList("mine");

  const remove =
    useRemoveZone();

  const resolve =
    useResolveZone();

  const errorToast =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState<{ zone: Zone | null } | null>(null);

  const [
    removing,
    setRemoving,
  ] =
    useState<Zone | null>(null);

  const [
    test,
    setTest,
  ] =
    useState<{ point: [number, number] | null; area: string; amount: string }>({ point: null, area: "", amount: "" });

  const [
    testResult,
    setTestResult,
  ] =
    useState<{ result: ResolveResultDto | null; error: string | null } | null>(null);

  const [
    places,
    setPlaces,
  ] =
    useState<Place[] | null>(null);

  const [
    finding,
    setFinding,
  ] =
    useState(false);

  /*
   * Zones only serve online orders while the
   * branch takes them (delivery on): say so here,
   * where the owner draws them.
   */
  const canSeeOnline =
    useCan(DRC.settings);

  const online =
    useDirectSettings(canSeeOnline ? branchId : "");

  const onlineOff =
    online.isSuccess && (!online.data?.online_enabled || !online.data?.accept_delivery);

  const branch =
    branches.find((entry) => entry.id === branchId);

  const located =
    branchList.data?.find((entry) => entry.id === branchId);

  const branchPoint: [number, number] | null =
    located?.latitude !== null && located?.latitude !== undefined && located.longitude !== null && located.longitude !== undefined ? [located.latitude, located.longitude] : null;

  const list =
    zones.data ?? [];

  const currency =
    branch?.currencyCode ?? list[0]?.currency ?? "";

  const colorOf =
    (zone: Zone) => zoneColor(palette, Math.max(0, list.findIndex((entry) => entry.id === zone.id)));

  const ask =
    (next: typeof test) => {
      resolve
        .mutateAsync({
          branch_id: branchId,
          ...(next.point ? { latitude: next.point[0], longitude: next.point[1] } : {}),
          ...(next.area.trim() ? { area: next.area.trim() } : {}),
          ...(next.amount.trim() ? { order_amount: Number(next.amount.replace(",", ".")) } : {}),
        })
        .then((result) => setTestResult({ result, error: null }))
        .catch((error: unknown) => {
          const mapped = mapServerError(error);

          setTestResult({ result: null, error: tErrors(mapped.alert?.messageKey ?? mapped.field?.messageKey ?? "server.GENERIC", mapped.alert?.values) });
        });
    };

  /*
   * A typed name is found on the map first (a
   * drawn zone or a circle answers to a point
   * only); several places → the owner picks; none
   * (or no geocoder) → asked by name, which only
   * "neighbourhood list" zones answer.
   */
  const runTest =
    (next: typeof test) => {
      setTest(next);
      setPlaces(null);

      if (!next.point && !next.area.trim()) {
        return;
      }

      if (next.point) {
        ask(next);

        return;
      }

      setFinding(true);
      geocodePlace(next.area.trim(), i18n.resolvedLanguage ?? "ar")
        .then((found) => {
          if (found.length === 1) {
            const placed = { ...next, point: [found[0].latitude, found[0].longitude] as [number, number] };

            setTest(placed);
            ask(placed);
          } else if (found.length > 1) {
            setPlaces(found);
            setTestResult(null);
          } else {
            setPlaces([]);
            ask(next);
          }
        })
        .catch(() => {
          setPlaces([]);
          ask(next);
        })
        .finally(() => setFinding(false));
    };

  const drawable =
    list.filter((zone) => zone.isActive && (zone.polygon || (zone.center && zone.radiusM)));

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("zones.title")}
        description={t("zones.description")}
        actions={
          canManage && branchId ? (
            <Button onClick={() => setEditing({ zone: null })}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("zones.add")}
            </Button>
          ) : undefined
        }
      />

      <FormField
        id="zones-branch"
        label={t("zones.branch")}
        className="max-w-xs gap-1"
      >
        <Select
          aria-label={t("zones.branch")}
          dir={i18n.dir()}
          value={branchId}
          onValueChange={(value) => {
            setBranchId(value);
            setTestResult(null);
            setTest({ point: null, area: "", amount: "" });
          }}
          options={branches.map((entry) => ({ value: entry.id, label: entry.name }))}
        />
      </FormField>

      {onlineOff && (
        <InfoBanner
          tone="warning"
          icon={<MapPinned />}
          title={t("zones.onlineOff")}
          description={t("zones.onlineOffHint")}
          action={
            <Link
              to="/dining/online-settings"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              {t("zones.openOnline")}
            </Link>
          }
        />
      )}

            {branchList.isSuccess && !branchPoint && (
        <InfoBanner
          tone="warning"
          icon={<MapPin />}
          title={t("zones.noLocation")}
          description={t("zones.noLocationHint")}
          action={
            <Link
              to="/organization/branches"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              {t("zones.openBranches")}
            </Link>
          }
        />
      )}

      {zones.isPending ? (
        <Skeleton className="h-96 w-full" />
      ) : zones.isError ? (
        <ErrorState
          title={t("zones.error")}
          onRetry={() => {
            void zones.refetch();
          }}
          retryLabel={t("common.retry")}
        />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
          <div className="space-y-3">
            <Suspense fallback={<Skeleton className="h-[28rem] w-full" />}>
              <ZoneMap
                branch={branchPoint}
                branchLabel={branch?.name ?? ""}
                zones={drawable.map((zone) => ({ id: zone.id, name: zone.name, color: colorOf(zone), polygon: zone.polygon, center: zone.center, radiusM: zone.radiusM }))}
                pins={palette}
                marker={test.point}
                onMapClick={(point) => runTest({ ...test, point, area: "" })}
                className="h-[28rem]"
              />
            </Suspense>

            <SectionCard
              title={t("zones.test.title")}
              icon={<Search />}
            >
              <p className="mb-3 type-caption text-fg-muted">{t("zones.test.hint")}</p>
              <div className="grid gap-3 sm:grid-cols-[2fr_1fr_auto] sm:items-end">
                <FormField
                  id="zones-test-area"
                  label={t("zones.test.area")}
                  className="gap-1"
                >
                  <Input
                    id="zones-test-area"
                    value={test.area}
                    placeholder={test.point ? t("zones.test.point", { lat: test.point[0], lon: test.point[1] }) : t("zones.test.areaPlaceholder")}
                    onChange={(event) => {
                      setTest({ ...test, area: event.target.value, point: null });
                      setPlaces(null);
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") runTest({ ...test, point: null });
                    }}
                  />
                </FormField>
                <FormField
                  id="zones-test-amount"
                  label={t("zones.test.amount", { currency })}
                  className="gap-1"
                >
                  <Input
                    id="zones-test-amount"
                    dir="ltr"
                    inputMode="decimal"
                    value={test.amount}
                    onChange={(event) => setTest({ ...test, amount: event.target.value })}
                  />
                </FormField>
                <Button
                  variant="outline"
                  disabled={resolve.isPending || finding || (!test.point && !test.area.trim())}
                  onClick={() => runTest(test.area.trim() ? { ...test, point: null } : test)}
                >
                  <MapPinned className="size-4" />
                  {t("zones.test.run")}
                </Button>
              </div>
              {places && places.length > 1 && (
                <div className="mt-3 space-y-2">
                  <p className="type-body-sm font-semibold text-fg">{t("zones.test.pickPlace")}</p>
                  <div className="flex flex-wrap gap-2">
                    {places.map((place) => (
                      <Button
                        key={`${place.latitude},${place.longitude}`}
                        size="sm"
                        variant="outline"
                        onClick={() => runTest({ ...test, point: [place.latitude, place.longitude] })}
                      >
                        <MapPin className="size-4" />
                        {place.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {places && places.length === 0 && testResult && !testResult.result && <p className="mt-2 type-caption text-fg-muted">{t("zones.test.notFoundOnMap")}</p>}
              {testResult && (
                <div className="mt-3">
                  {testResult.result ? (
                    <ResolveResult result={testResult.result} />
                  ) : (
                    <p className="rounded-card bg-danger/5 p-3 type-body-sm text-danger">{testResult.error}</p>
                  )}
                </div>
              )}
            </SectionCard>
          </div>

          <div className="space-y-3">
            {list.length === 0 ? (
              <div className="rounded-card border border-border bg-surface">
                <EmptyState
                  icon={
                    <MapPinned
                      aria-hidden="true"
                      className="size-6"
                    />
                  }
                  title={t("zones.empty")}
                  description={t("zones.emptyHint")}
                />
              </div>
            ) : (
              list.map((zone) => {
                const Icon = TYPE_ICON[zone.type];

                return (
                  <article
                    key={zone.id}
                    className={`space-y-2 rounded-card border border-border bg-surface p-4 ${zone.isActive ? "" : "opacity-70"}`}
                  >
                    <header className="flex items-start gap-3">
                      <span
                        aria-hidden="true"
                        className="mt-1 size-3 shrink-0 rounded-full"
                        style={{ backgroundColor: colorOf(zone) }}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="flex flex-wrap items-center gap-2 font-semibold text-fg">
                          {zone.name}
                          {!zone.isActive && <Badge variant="neutral">{t("zones.inactive")}</Badge>}
                        </p>
                        <p className="inline-flex items-center gap-1 type-caption text-fg-muted">
                          <Icon
                            aria-hidden="true"
                            className="size-3.5"
                          />
                          {zone.type === "radius" && zone.radiusM
                            ? t("zones.radiusOf", { km: new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(zone.radiusM / 1000) })
                            : t(`zones.type.${zone.type}.title`)}
                          {" · "}
                          {t("zones.priorityN", { n: zone.priority })}
                        </p>
                      </div>
                      {canManage && (
                        <div className="flex shrink-0 gap-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={t("zones.editName", { name: zone.name })}
                            onClick={() => setEditing({ zone })}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={t("zones.removeName", { name: zone.name })}
                            onClick={() => setRemoving(zone)}
                          >
                            <Archive className="size-4" />
                          </Button>
                        </div>
                      )}
                    </header>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 type-caption">
                      <dt className="text-fg-muted">{t("zones.fields.fee")}</dt>
                      <dd className="text-fg">
                        <FeeSummary zone={zone} />
                      </dd>
                      <dt className="text-fg-muted">{t("zones.minOrderShort")}</dt>
                      <dd className="text-fg">{zone.minOrder ? `${formatMoney(zone.minOrder, locale, currencyDecimals(zone.currency))} ${zone.currency ?? ""}` : t("zones.none")}</dd>
                      <dt className="text-fg-muted">{t("zones.etaShort")}</dt>
                      <dd className="text-fg">{zone.etaMinutes ? t("zones.test.eta", { count: zone.etaMinutes }) : "—"}</dd>
                    </dl>
                    {zone.type === "named_area" && zone.areas.length > 0 && (
                      <ul className="flex flex-wrap gap-1.5">
                        {zone.areas.map((name) => (
                          <li
                            key={name}
                            className="rounded-full bg-surface-muted px-2.5 py-0.5 type-caption text-fg-secondary"
                          >
                            {name}
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                );
              })
            )}
          </div>
        </div>
      )}

      {editing && branch && (
        <ZoneFormSheet
          zone={editing.zone}
          branchId={branchId}
          branchName={branch.name}
          branchPoint={branchPoint}
          currency={currency}
          others={list.filter((zone) => zone.id !== editing.zone?.id && zone.isActive)}
          palette={palette}
          color={editing.zone ? colorOf(editing.zone) : zoneColor(palette, list.length)}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={t("zones.removeTitle", { name: removing.name })}
          description={t("zones.removeDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("zones.remove")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            const result = await remove.mutateAsync(removing.id);

            toast.success(result.deleted ? t("zones.deleted", { name: removing.name }) : t("zones.archived", { name: removing.name }));
          }}
          onConfirmError={errorToast}
        />
      )}
    </section>
  );
}
