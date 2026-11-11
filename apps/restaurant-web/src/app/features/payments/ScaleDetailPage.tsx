import {
  useState,
} from "react";

import {
  Eraser,
  KeyRound,
  NotebookPen,
  Pencil,
  RotateCcw,
  Trash2,
  Weight,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  InfoBanner,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  useTerminalNames,
} from "../pos/pos-common";

import {
  SCL,
  useBranchName,
  useDeleteScale,
  useRotateScaleToken,
  useScale,
  useScaleCommand,
  useScaleReadings,
} from "./payments-api";

import {
  bridgeAddress,
  formatWeight,
  readingWeight,
} from "./payments.logic";

import {
  WeighNowCard,
} from "./ScaleWeigh";

import {
  ManualReadingSheet,
  ScaleSheet,
  TareSheet,
} from "./ScaleSheets";

import {
  Card,
  CopyField,
  Fact,
  OnceSecretSheet,
  ToneBadge,
} from "./payments-ui";

const READINGS_LIMIT = 50;

/*
 * ==========================================
 * SCALE — /payments/scales/:id (N1_PAY §8.1)
 * ==========================================
 *
 * Live weight, tare / zero, readings, a manual
 * reading (audited), the bridge token.
 */
export function ScaleDetailPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const navigate = useNavigate();
  const showError = useErrorToast();
  const canManage = useCan(SCL.manage);
  const canManual = useCan(SCL.manual);
  const branchName = useBranchName();
  const terminalName = useTerminalNames();
  const query = useScale(id);
  const readings = useScaleReadings(id, READINGS_LIMIT);
  const command = useScaleCommand();
  const rotate = useRotateScaleToken();
  const remove = useDeleteScale();
  const [sheet, setSheet] = useState<"edit" | "tare" | "manual" | "rotate" | "delete" | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const scale = query.data;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const last = scale?.last_reading ?? readings.data?.[0] ?? null;
  const tare = scale?.tare ?? scale?.tare_value ?? last?.tare ?? null;
  const rows = readings.data ?? [];

  const run = async (action: "clear-tare" | "zero") => {
    if (!scale) return;

    try {
      await command.mutateAsync({ id: scale.id, action });
      toast.success(t(action === "zero" ? "scales.zeroSent" : "scales.tareCleared"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : notFound ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/payments/scales", label: t("scales.back") }}
        tabsLabel={t("scales.title")}
        header={{
          title: scale ? <bdi>{scale.name}</bdi> : "",
          subtitle: scale ? <bdi>{branchName(scale.branch_id)}</bdi> : undefined,
          status: scale ? <ToneBadge tone={scale.is_active === false ? "neutral" : scale.online ? "success" : "warning"}>{t(scale.is_active === false ? "common.inactive" : scale.online ? "scales.online" : "scales.offline")}</ToneBadge> : undefined,
          actions: scale ? (
            <div className="flex flex-wrap gap-2">
              {canManage && (
                <>
                  <Button variant="outline" onClick={() => setSheet("tare")}>
                    <Weight aria-hidden="true" className="size-4" />
                    {t("scales.tare")}
                  </Button>
                  <Button variant="outline" disabled={command.isPending} onClick={() => void run("clear-tare")}>
                    <Eraser aria-hidden="true" className="size-4" />
                    {t("scales.clearTare")}
                  </Button>
                  <Button variant="outline" disabled={command.isPending} onClick={() => void run("zero")}>
                    <RotateCcw aria-hidden="true" className="size-4" />
                    {t("scales.zero")}
                  </Button>
                </>
              )}
              {canManual && (
                <Button variant="outline" onClick={() => setSheet("manual")}>
                  <NotebookPen aria-hidden="true" className="size-4" />
                  {t("scales.manualReading")}
                </Button>
              )}
              {canManage && (
                <>
                  <Button variant="outline" onClick={() => setSheet("edit")}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("common.edit")}
                  </Button>
                  <Button variant="destructive-outline" onClick={() => setSheet("delete")}>
                    <Trash2 aria-hidden="true" className="size-4" />
                    {t("common.delete")}
                  </Button>
                </>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          scale ? (
            <>
              {scale.is_active !== false && !scale.online && <InfoBanner tone="warning" title={t("scales.offlineTitle")} description={t("scales.offlineHint")} />}
              {scale.has_bridge_token === false && <InfoBanner tone="warning" title={t("scales.noToken")} description={t("scales.noTokenHint")} />}
            </>
          ) : undefined
        }
        tabs={[
          {
            value: "overview",
            label: t("scales.overview"),
            content: scale && (
              <div className="space-y-4">
                <WeighNowCard scale={scale} />
                <Card title={t("scales.lastReading")}>
                  <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
                    <p className="text-3xl font-bold tabular-nums text-fg"><bdi>{formatWeight(readingWeight(last), last?.unit ?? scale.unit, language, scale.decimals ?? 3)}</bdi></p>
                    {last && <ToneBadge tone={last.stable === false ? "warning" : "success"}>{t(last.stable === false ? "scales.unstable" : "scales.stable")}</ToneBadge>}
                    {last?.overload && <ToneBadge tone="danger">{t("scales.overload")}</ToneBadge>}
                  </div>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("scales.tareNow")} value={<bdi className="tabular-nums">{formatWeight(tare, scale.unit, language)}</bdi>} />
                    <Fact label={t("scales.recordedAt")} value={last?.recorded_at ?? last?.created_at ? formatDateTime(last?.recorded_at ?? last?.created_at ?? "", language) : "—"} />
                    <Fact label={t("scales.lastSeenLabel")} value={scale.last_seen_at ? formatDateTime(scale.last_seen_at, language) : "—"} />
                  </dl>
                </Card>
                <Card title={t("scales.settings")}>
                  <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    <Fact label={t("scales.terminal")} value={scale.terminal_id ? <bdi>{terminalName(scale.terminal_id)}</bdi> : t("scales.noTerminal")} />
                    <Fact label={t("scales.protocol")} value={t(`scales.protocols.${scale.protocol}`, { defaultValue: "—" })} />
                    <Fact label={t("scales.unit")} value={t(`scales.units.${scale.unit}`, { defaultValue: scale.unit })} />
                    <Fact label={t("scales.capacity")} value={scale.capacity ? <bdi className="tabular-nums">{formatWeight(scale.capacity, scale.unit, language)}</bdi> : "—"} />
                    <Fact label={t("scales.decimals")} value={scale.decimals != null ? scale.decimals.toLocaleString(language) : "—"} />
                    <Fact label={t("scales.maxAge")} value={scale.max_age_seconds != null ? t("scales.seconds", { count: scale.max_age_seconds, value: scale.max_age_seconds.toLocaleString(language) }) : "—"} />
                    <Fact label={t("scales.stableRequired")} value={t(scale.stable_required === false ? "common.no" : "common.yes")} />
                  </dl>
                </Card>
                <Card
                  title={t("scales.bridge")}
                  description={t("scales.bridgeHint")}
                  aside={
                    canManage ? (
                      <Button size="sm" variant="outline" onClick={() => setSheet("rotate")}>
                        <KeyRound aria-hidden="true" className="size-4" />
                        {t(scale.has_bridge_token === false ? "scales.issueToken" : "scales.rotateToken")}
                      </Button>
                    ) : undefined
                  }
                >
                  <Fact label={t("scales.token")} value={t(scale.has_bridge_token === false ? "scales.tokenNotIssued" : "scales.tokenIssued")} />
                  <div className="space-y-1">
                    <p className="type-caption text-fg-secondary">{t("scales.bridgeAddress")}</p>
                    <CopyField value={bridgeAddress(scale.id)} />
                  </div>
                </Card>
              </div>
            ),
          },
          {
            value: "readings",
            label: t("scales.readings"),
            content: scale && (
              <Card title={t("scales.readings")} description={t("scales.readingsHint", { count: READINGS_LIMIT })}>
                {readings.isPending ? (
                  <p className="type-body-sm text-fg-secondary">{t("common.loading")}</p>
                ) : rows.length === 0 ? (
                  <p className="type-body-sm text-fg-secondary">{t("scales.noReadings")}</p>
                ) : (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("common.date")}</TableHead>
                          <TableHead>{t("scales.net")}</TableHead>
                          <TableHead>{t("scales.gross")}</TableHead>
                          <TableHead>{t("scales.tareShort")}</TableHead>
                          <TableHead>{t("scales.source")}</TableHead>
                          <TableHead>{t("common.status")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {rows.map((row) => (
                          <TableRow key={row.id}>
                            <TableCell>{row.recorded_at ?? row.created_at ? formatDateTime(row.recorded_at ?? row.created_at ?? "", language) : "—"}</TableCell>
                            <TableCell className="font-semibold tabular-nums"><bdi>{formatWeight(readingWeight(row), row.unit ?? scale.unit, language)}</bdi></TableCell>
                            <TableCell className="tabular-nums"><bdi>{formatWeight(row.gross, row.unit ?? scale.unit, language)}</bdi></TableCell>
                            <TableCell className="tabular-nums"><bdi>{formatWeight(row.tare, row.unit ?? scale.unit, language)}</bdi></TableCell>
                            <TableCell>
                              {row.source ? t(`scales.sources.${row.source}`, { defaultValue: t("scales.sources.other") }) : "—"}
                              {row.reason && <p className="type-caption text-fg-secondary"><bdi>{row.reason}</bdi></p>}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap gap-1">
                                <ToneBadge tone={row.stable === false ? "warning" : "success"}>{t(row.stable === false ? "scales.unstable" : "scales.stable")}</ToneBadge>
                                {row.consumed_at && <ToneBadge tone="neutral">{t("scales.used")}</ToneBadge>}
                              </div>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </Card>
            ),
          },
        ]}
      />
      {scale && sheet === "edit" && <ScaleSheet scale={scale} initialBranch={scale.branch_id} onClose={() => setSheet(null)} />}
      {scale && sheet === "tare" && <TareSheet scale={scale} onClose={() => setSheet(null)} />}
      {scale && sheet === "manual" && <ManualReadingSheet scale={scale} onClose={() => setSheet(null)} />}
      {scale && sheet === "rotate" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("scales.rotateToken")}
          description={t("scales.rotateHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("scales.rotateConfirm")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            const result = await rotate.mutateAsync(scale.id);

            setToken(result?.bridge_token ?? "");
          }}
          onConfirmError={showError}
        />
      )}
      {scale && token !== null && <OnceSecretSheet title={t("scales.tokenTitle", { name: scale.name })} secret={token} address={bridgeAddress(scale.id)} onClose={() => setToken(null)} />}
      {scale && sheet === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("scales.deleteTitle")}
          description={t("scales.deleteHint", { name: scale.name })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.deleting")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(scale.id);
            toast.success(t("scales.deleted"));
            navigate("/payments/scales");
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
