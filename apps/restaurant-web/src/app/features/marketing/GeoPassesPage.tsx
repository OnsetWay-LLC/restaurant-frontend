import {
  useState,
} from "react";

import {
  Ban,
  RefreshCw,
  RotateCcw,
  WalletCards,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  useGeoOffers,
  usePasses,
  usePassStep,
  useRefreshPasses,
  useVoidPasses,
  type GeoPass,
} from "./geo-common";

import {
  useGeoErrorToast,
} from "./geo-errors";

import {
  oneOf,
  PASS_STATUSES,
  PLATFORMS,
  VOID_REASONS,
  type Platform,
} from "./geo-logic";

const LIMIT = 25;
const ALL = "all";

/*
 * Void every pass of one offer and/or platform
 * (one filter at least — GEO_VOID_FILTER_REQUIRED).
 */
function BulkVoidSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const offers = useGeoOffers();
  const bulk = useVoidPasses();
  const [offerId, setOfferId] = useState(ALL);
  const [platform, setPlatform] = useState(ALL);
  const ready = offerId !== ALL || platform !== ALL;

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("geo.passes.bulkTitle")}
      description={t("geo.passes.bulkHint")}
      submitLabel={t("geo.passes.voidAll")}
      submitVariant="destructive"
      submitDisabled={!ready}
      isSubmitting={bulk.isPending}
      isDirty={ready}
      size="md"
      onSubmit={async () => {
        if (!ready) return;

        try {
          const result = await bulk.mutateAsync({ ...(offerId !== ALL ? { offer_id: offerId } : {}), ...(platform !== ALL ? { platform: platform as Platform } : {}) });
          const count = typeof result?.voided === "number" ? result.voided : typeof result?.count === "number" ? result.count : null;

          toast.success(count === null ? t("geo.passes.voidedSome") : t("geo.passes.voidedCount", { count }));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="geo-void-offer" label={t("geo.passes.offer")}>
        <Select
          aria-label={t("geo.passes.offer")}
          dir={i18n.dir()}
          value={offerId}
          onValueChange={setOfferId}
          options={[{ value: ALL, label: t("geo.passes.anyOffer") }, ...(offers.data ?? []).map((offer) => ({ value: offer.id, label: (language.startsWith("ar") ? offer.title_ar : offer.title_en) || offer.name }))]}
        />
      </FormField>
      <FormField id="geo-void-platform" label={t("geo.passes.platform")}>
        <Select
          aria-label={t("geo.passes.platform")}
          dir={i18n.dir()}
          value={platform}
          onValueChange={setPlatform}
          options={[{ value: ALL, label: t("geo.passes.anyPlatform") }, ...PLATFORMS.map((value) => ({ value, label: t(`geo.wallet.kinds.${value}`) }))]}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * ISSUED PASSES — /marketing/geo/passes (G1 §4)
 * ==========================================
 *
 * Every pass handed out: void one (or many),
 * bring one back, or push the latest text to
 * Google.
 */
export function GeoPassesPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useGeoErrorToast();
  const list = useListUrlState(["platform", "status"]);
  const query = usePasses({ platform: list.filters.platform, status: list.filters.status, page: list.page, limit: LIMIT });
  const step = usePassStep();
  const refresh = useRefreshPasses();
  const [confirm, setConfirm] = useState<{ row: GeoPass; step: "void" | "reactivate" } | null>(null);
  const [bulk, setBulk] = useState(false);
  const rows = query.data?.items ?? [];
  const reasonText = (reason: string | null) => (reason ? t(`geo.passes.reasons.${oneOf(VOID_REASONS, reason) ?? "other"}`) : null);

  return (
    <>
      <ListPageTemplate
        title={t("geo.passes.title")}
        description={t("geo.passes.description")}
        total={query.data?.total}
        primaryAction={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              disabled={refresh.isPending}
              onClick={() => {
                refresh
                  .mutateAsync()
                  .then(() => toast.success(t("geo.passes.refreshed")))
                  .catch(showError);
              }}
            >
              <RefreshCw aria-hidden="true" className={`size-4 ${refresh.isPending ? "animate-spin" : ""}`} />
              {t("geo.passes.refresh")}
            </Button>
            <Button variant="outline" onClick={() => setBulk(true)}>
              <Ban aria-hidden="true" className="size-4" />
              {t("geo.passes.bulk")}
            </Button>
          </div>
        }
        filters={
          <div className="flex flex-wrap gap-2">
            <Select
              aria-label={t("geo.passes.platform")}
              dir={i18n.dir()}
              value={list.filters.platform ?? ALL}
              onValueChange={(value) => list.setFilter("platform", value === ALL ? null : value)}
              options={[{ value: ALL, label: t("geo.passes.anyPlatform") }, ...PLATFORMS.map((value) => ({ value, label: t(`geo.wallet.kinds.${value}`) }))]}
            />
            <Select
              aria-label={t("geo.passes.status")}
              dir={i18n.dir()}
              value={list.filters.status ?? ALL}
              onValueChange={(value) => list.setFilter("status", value === ALL ? null : value)}
              options={[{ value: ALL, label: t("geo.passes.anyStatus") }, ...PASS_STATUSES.map((value) => ({ value, label: t(`geo.passes.statuses.${value}`) }))]}
            />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.platform || list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <WalletCards aria-hidden="true" className="size-6" />, title: t("geo.passes.empty"), description: t("geo.passes.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("geo.passes.platform")}</TableHead>
                <TableHead>{t("geo.passes.offer")}</TableHead>
                <TableHead>{t("geo.passes.holder")}</TableHead>
                <TableHead>{t("geo.passes.status")}</TableHead>
                <TableHead>{t("geo.passes.sync")}</TableHead>
                <TableHead>{t("geo.passes.issued")}</TableHead>
                <TableHead className="text-end">{t("common.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{t(`geo.wallet.kinds.${row.platform}`, { defaultValue: "—" })}</TableCell>
                  <TableCell><bdi>{row.offer_name || t("geo.passes.restaurantCard")}</bdi></TableCell>
                  <TableCell>{row.phone_masked ? <bdi dir="ltr">{row.phone_masked}</bdi> : "—"}</TableCell>
                  <TableCell>
                    <span className="flex flex-col gap-0.5">
                      <Badge variant={row.status === "active" ? "success" : "neutral"}>{t(`geo.passes.statuses.${row.status === "active" ? "active" : "voided"}`)}</Badge>
                      {row.status === "voided" && reasonText(row.void_reason) && <span className="type-caption text-fg-secondary">{reasonText(row.void_reason)}</span>}
                    </span>
                  </TableCell>
                  <TableCell>
                    {row.platform === "google" && row.google_sync_status ? (
                      <Badge variant={row.google_sync_status === "ok" ? "success" : row.google_sync_status === "failed" ? "danger" : "neutral"}>{t(`geo.passes.syncStatuses.${row.google_sync_status}`)}</Badge>
                    ) : (
                      "—"
                    )}
                  </TableCell>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                  <TableCell className="text-end">
                    {row.status === "active" ? (
                      <Button size="sm" variant="ghost" onClick={() => setConfirm({ row, step: "void" })}>
                        <Ban aria-hidden="true" className="size-4" />
                        {t("geo.passes.void")}
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setConfirm({ row, step: "reactivate" })}>
                        <RotateCcw aria-hidden="true" className="size-4" />
                        {t("geo.passes.reactivate")}
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {bulk && <BulkVoidSheet onClose={() => setBulk(false)} />}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirm(null)}
          title={t(confirm.step === "void" ? "geo.passes.voidTitle" : "geo.passes.reactivateTitle")}
          description={t(confirm.step === "void" ? "geo.passes.voidHint" : "geo.passes.reactivateHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(confirm.step === "void" ? "geo.passes.void" : "geo.passes.reactivate")}
          confirmLoadingLabel={t("common.working")}
          confirmVariant={confirm.step === "void" ? "destructive" : "primary"}
          onConfirm={async () => {
            await step.mutateAsync({ id: confirm.row.id, step: confirm.step });
            toast.success(t(confirm.step === "void" ? "geo.passes.voided" : "geo.passes.reactivated"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
