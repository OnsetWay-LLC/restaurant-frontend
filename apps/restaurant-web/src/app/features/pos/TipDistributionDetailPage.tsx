import {
  useState,
} from "react";

import {
  Check,
  Coins,
  HandHeart,
  RefreshCw,
  Receipt,
  X,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  formatDay,
  formatMinutes,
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
  Badge,
  Button,
  ConfirmDialog,
  InfoBanner,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  POS,
  useStaff,
  useTipDistribution,
  useTipDistributionAction,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  sharesOf,
  TIP_STATUS_TONE,
  tipTotals,
  warningsOf,
} from "./pos-logic";

import {
  Fact,
} from "./pos-ui";

type Action = "recalculate" | "cancel" | "approve";

/*
 * ==========================================
 * TIP DISTRIBUTION — /pos/tip-distributions/:id
 * (W3 §5)
 * ==========================================
 *
 * One period's pool and each employee's share.
 * A draft can be worked out again, approved
 * (then it goes to payroll) or cancelled.
 */
export function TipDistributionDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const staff = useStaff();
  const canManage = useCan(POS.tipManage);
  const canApprove = useCan(POS.tipApprove);
  const query = useTipDistribution(id);
  const act = useTipDistributionAction();
  const [confirming, setConfirming] = useState<Action | null>(null);
  const row = query.data;
  const totals = tipTotals(row);
  const shares = sharesOf(row?.shares ?? []);
  const warnings = warningsOf(row?.warnings);
  const draft = row?.status === "draft";

  const run = (action: Action) =>
    act
      .mutateAsync({ id: row?.id ?? "", action })
      .then(() => {
        toast.success(t(`tipDist.done.${action}`));
      });

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/pos/tip-distributions", label: t("tipDist.back") }}
        tabsLabel={t("tipDist.tabs")}
        header={{
          title: row ? t("tipDist.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) }) : "",
          subtitle: row?.payroll_month ? t("tipDist.forPayroll", { month: row.payroll_month }) : undefined,
          status: row ? <Badge variant={TIP_STATUS_TONE[row.status] ?? "neutral"}>{t(`tipDist.statuses.${row.status}`)}</Badge> : undefined,
          actions: row && draft ? (
            <div className="flex flex-wrap gap-2">
              {canManage && (
                <Button
                  variant="outline"
                  disabled={act.isPending}
                  onClick={() => {
                    void run("recalculate").catch(showError);
                  }}
                >
                  <RefreshCw aria-hidden="true" className="size-4" />
                  {t("tipDist.recalculate")}
                </Button>
              )}
              {canManage && (
                <Button variant="outline" onClick={() => setConfirming("cancel")}>
                  <X aria-hidden="true" className="size-4" />
                  {t("tipDist.cancel")}
                </Button>
              )}
              {canApprove && (
                <Button onClick={() => setConfirming("approve")}>
                  <Check aria-hidden="true" className="size-4" />
                  {t("tipDist.approve")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          warnings.length > 0 && (
            <InfoBanner
              tone="warning"
              title={t("tipDist.warningsTitle")}
              description={warnings.map((warning) => t(`tipDist.warnings.${warning.code}`, { name: warning.name ?? "—", defaultValue: t("tipDist.warnings.other") })).join(" ")}
            />
          )
        }
        tabs={[
          {
            value: "shares",
            label: t("tipDist.shares"),
            count: shares.length,
            content: row && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("tipDist.tips")} value={format(totals.tips)} />
                  <StatTile icon={<Receipt aria-hidden="true" className="size-5" />} label={t("tipDist.service")} value={format(totals.service)} />
                  <StatTile icon={<HandHeart aria-hidden="true" className="size-5" />} label={t("tipDist.total")} value={format(totals.total)} tone="success" />
                </div>
                {shares.length === 0 ? (
                  <p className="type-body-sm text-fg-secondary">{t("tipDist.noShares")}</p>
                ) : (
                  <div className="overflow-x-auto rounded-card border border-border bg-surface">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>{t("common.staff")}</TableHead>
                          <TableHead>{t("tipDist.position")}</TableHead>
                          <TableHead>{t("tips.hours")}</TableHead>
                          <TableHead>{t("tipDist.share")}</TableHead>
                          <TableHead>{t("tipDist.inPayroll")}</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {shares.map((share) => (
                          <TableRow key={share.key}>
                            <TableCell><bdi className="font-semibold text-fg">{share.name}</bdi></TableCell>
                            <TableCell>
                              <bdi>{share.position ?? "—"}</bdi>
                              {share.weight !== null && <p className="type-caption text-fg-secondary">{t("tipDist.weightOf", { weight: Number(share.weight).toLocaleString(language) })}</p>}
                            </TableCell>
                            <TableCell>{share.hours === null ? "—" : formatMinutes(Math.round(share.hours * 60), language)}</TableCell>
                            <TableCell className="tabular-nums font-semibold">{format(share.amount)}</TableCell>
                            <TableCell>{share.applied ? <Badge variant="success">{formatDateTime(share.applied, language)}</Badge> : "—"}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </div>
            ),
          },
          {
            value: "details",
            label: t("tipDist.details"),
            content: row && (
              <Card title={t("tipDist.details")}>
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Fact label={t("tipDist.method")} value={row.method ? t(`tipDist.methods.${row.method}`) : "—"} />
                  <Fact label={t("tipDist.includeService")} value={row.include_service_charge === undefined ? "—" : t(row.include_service_charge ? "tipDist.yes" : "tipDist.no")} />
                  <Fact label={t("tipDist.payrollMonth")} value={<bdi dir="ltr">{row.payroll_month ?? "—"}</bdi>} />
                  <Fact label={t("tipDist.approvedBy")} value={row.approved_by ? <bdi>{staff.nameOf(row.approved_by)}</bdi> : "—"} />
                  <Fact label={t("tipDist.approvedAt")} value={row.approved_at ? formatDateTime(row.approved_at, language) : "—"} />
                  <Fact label={t("tipDist.notes")} value={<bdi>{row.notes || "—"}</bdi>} />
                </dl>
              </Card>
            ),
          },
        ]}
      />

      {confirming && confirming !== "recalculate" && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirming(null)}
          title={t(`tipDist.confirm.${confirming}Title`)}
          description={t(`tipDist.confirm.${confirming}Hint`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`tipDist.${confirming}`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={confirming === "cancel" ? "destructive" : "primary"}
          onConfirm={() => run(confirming)}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
