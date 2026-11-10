import {
  useState,
} from "react";

import {
  AlertTriangle,
  RefreshCw,
  UtensilsCrossed,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDateTime,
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
  SectionCard,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useMenuSyncPreview,
  useMenuSyncState,
  useRunMenuSync,
} from "./platform.queries";

import {
  usePlatformLookups,
} from "./platform-hooks";

import type {
  MenuSyncRunResult,
} from "./platform.types";

/*
 * ==========================================
 * MENU SYNC & AVAILABILITY (N5 §5)
 * ==========================================
 *
 * What the platform would get now (name,
 * price, available or "86"), what it last
 * got, and "sync now". Automatic sync runs
 * every few minutes when enabled on the
 * company's integration.
 */
const KNOWN_SYNC_ERRORS = new Set(["DLV_PLAT_ADAPTER_DISABLED", "DLV_PROVIDER_BRANCH_NOT_LINKED"]);

function SyncProblem({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const { t } = useTranslation("restaurant/delivery");
  const code = toApiError(error).code;

  if (code && KNOWN_SYNC_ERRORS.has(code)) {
    return <InfoBanner tone="warning" icon={<AlertTriangle />} title={t(`platform.sync.problem.${code}`)} description={t(`platform.sync.problem.${code}_hint`)} />;
  }

  return <ErrorState title={t("platform.sync.error")} onRetry={onRetry} retryLabel={t("common.retry")} />;
}

const priceText = (price: string | number | null | undefined) => (price === null || price === undefined || price === "" ? "—" : String(Number(price)));

export function MenuSyncTab({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const errorToast = useErrorToast();
  const lookups = usePlatformLookups();
  const [providerId, setProviderId] = useState("");
  const [branchId, setBranchId] = useState("");
  const [confirmFull, setConfirmFull] = useState(false);
  const [results, setResults] = useState<MenuSyncRunResult[] | null>(null);
  const provider = lookups.providers.find((entry) => entry.id === providerId);
  const linked = (provider?.branches ?? []).filter((branch) => branch.isActive);
  const preview = useMenuSyncPreview(providerId, branchId);
  const state = useMenuSyncState(providerId, branchId);
  const run = useRunMenuSync();

  const start = async (full: boolean) => {
    const done = await run.mutateAsync({ provider_id: providerId, branch_id: branchId || undefined, full: full || undefined });

    setResults(done);
    toast.success(t("platform.sync.queued"));
  };

  const rows = preview.data ?? [];
  const sent = state.data ?? [];
  const unavailable = rows.filter((row) => !row.available).length;

  return (
    <div className="space-y-5">
      <p className="type-body-sm text-fg-secondary">{t("platform.sync.intro")}</p>

      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <FormField id="sync-provider" label={t("platform.common.provider")} required>
          <Select
            aria-label={t("platform.common.provider")}
            dir={i18n.dir()}
            value={providerId}
            placeholder={t("platform.common.pickProvider")}
            onValueChange={(value) => {
              setProviderId(value);
              setBranchId("");
              setResults(null);
            }}
            options={lookups.providers.map((entry) => ({ value: entry.id, label: entry.name }))}
          />
        </FormField>
        <FormField id="sync-branch" label={t("platform.common.branch")}>
          <Select
            aria-label={t("platform.common.branch")}
            dir={i18n.dir()}
            disabled={!providerId}
            value={branchId || "all"}
            onValueChange={(value) => {
              setBranchId(value === "all" ? "" : value);
              setResults(null);
            }}
            options={[
              { value: "all", label: t("platform.sync.allLinked") },
              ...linked.map((branch) => ({ value: branch.branchId, label: branch.branchName ?? lookups.branchName(branch.branchId) })),
            ]}
          />
        </FormField>
      </div>

      {!providerId ? (
        <EmptyState icon={<UtensilsCrossed aria-hidden="true" className="size-6" />} title={t("platform.sync.pickFirst")} />
      ) : (
        <>
          {canManage && (
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={run.isPending}
                isLoading={run.isPending}
                loadingText={t("platform.sync.running")}
                onClick={() => {
                  start(false).catch(errorToast);
                }}
              >
                <RefreshCw className="size-4" />
                {t("platform.sync.runAvailability")}
              </Button>
              <Button variant="outline" disabled={run.isPending} onClick={() => setConfirmFull(true)}>
                {t("platform.sync.runFull")}
              </Button>
            </div>
          )}

          {results && (
            <InfoBanner
              tone="success"
              title={t("platform.sync.resultTitle")}
              description={
                <ul className="space-y-0.5">
                  {results.map((result) => (
                    <li key={result.branch_id}>
                      {t("platform.sync.resultLine", {
                        branch: lookups.branchName(result.branch_id),
                        mode: t(`platform.sync.mode.${result.mode}`),
                        queued: result.items_queued,
                        total: result.items_total,
                      })}
                    </li>
                  ))}
                </ul>
              }
            />
          )}

          <SectionCard
            title={t("platform.sync.previewTitle")}
            actions={rows.length > 0 ? <Badge variant={unavailable ? "warning" : "success"}>{t("platform.sync.unavailableCount", { count: unavailable })}</Badge> : undefined}
          >
            {preview.isPending ? (
              <Skeleton className="h-40 w-full" />
            ) : preview.isError ? (
              <SyncProblem
                error={preview.error}
                onRetry={() => {
                  void preview.refetch();
                }}
              />
            ) : rows.length === 0 ? (
              <EmptyState title={t("platform.sync.previewEmpty")} />
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("platform.sync.columns.item")}</TableHead>
                      <TableHead>{t("platform.sync.columns.price")}</TableHead>
                      <TableHead>{t("platform.sync.columns.available")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rows.map((row) => (
                      <TableRow key={row.code}>
                        <TableCell>
                          <p className="font-medium text-fg">{row.name}</p>
                          <bdi dir="ltr" className="font-mono type-caption text-fg-muted">
                            {row.code}
                          </bdi>
                        </TableCell>
                        <TableCell>
                          <bdi dir="ltr">{priceText(row.price)}</bdi>
                        </TableCell>
                        <TableCell>
                          <Badge variant={row.available ? "success" : "danger"}>{t(row.available ? "platform.sync.available" : "platform.sync.unavailable")}</Badge>
                          {!row.available && row.reason && <p className="type-caption text-fg-muted">{t(`platform.sync.reason.${row.reason.replace(/\s+/g, "_")}`, { defaultValue: row.reason })}</p>}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </SectionCard>

          <SectionCard title={t("platform.sync.stateTitle")}>
            {state.isPending ? (
              <Skeleton className="h-32 w-full" />
            ) : state.isError ? (
              <SyncProblem
                error={state.error}
                onRetry={() => {
                  void state.refetch();
                }}
              />
            ) : sent.length === 0 ? (
              <EmptyState title={t("platform.sync.stateEmpty")} />
            ) : (
              <ul className="divide-y divide-border">
                {sent.map((row) => {
                  const at = row.last_sent_at ?? row.sent_at;

                  return (
                    <li key={row.code} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2">
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium text-fg">{row.name ?? row.code}</span>
                        {at && <span className="block type-caption text-fg-muted">{formatDateTime(at, locale)}</span>}
                      </span>
                      {row.price !== undefined && row.price !== null && <bdi dir="ltr" className="type-body-sm text-fg-secondary">{priceText(row.price)}</bdi>}
                      {row.available !== undefined && row.available !== null && (
                        <Badge variant={row.available ? "success" : "danger"}>{t(row.available ? "platform.sync.available" : "platform.sync.unavailable")}</Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </SectionCard>
        </>
      )}

      {confirmFull && (
        <ConfirmDialog
          open
          onOpenChange={setConfirmFull}
          title={t("platform.sync.fullTitle")}
          description={t("platform.sync.fullHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("platform.sync.runFull")}
          confirmLoadingLabel={t("platform.sync.running")}
          confirmVariant="primary"
          onConfirm={() => start(true)}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
