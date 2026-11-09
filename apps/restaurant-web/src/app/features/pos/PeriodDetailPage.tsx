import {
  useState,
} from "react";

import {
  CheckCircle2,
  CircleDashed,
  Lock,
  LockOpen,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  formatDay,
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
  Meter,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  POS,
  useClosePeriod,
  usePeriod,
  usePeriodReadiness,
  useReopenPeriod,
  useStaff,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  PERIOD_TONE,
  readinessSteps,
  REOPEN_MIN,
} from "./pos-logic";

import {
  Fact,
  ReasonSheet,
} from "./pos-ui";

/*
 * ==========================================
 * OPERATING PERIOD — /pos/periods/:id (W3 §7)
 * ==========================================
 *
 * What's left before the period can be closed,
 * closing it, and reopening it (with a reason,
 * by someone allowed to approve).
 */
export function PeriodDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { branches } = useBranchContext();
  const showError = usePosErrorToast();
  const staff = useStaff();
  const canClose = useCan(POS.periodUpdate);
  const canReopen = useCan(POS.periodApprove);
  const query = usePeriod(id);
  const period = query.data;
  const isClosed = period?.status === "closed";
  const readiness = usePeriodReadiness(id, Boolean(period) && !isClosed);
  const close = useClosePeriod();
  const reopen = useReopenPeriod();
  const [closing, setClosing] = useState(false);
  const [reopening, setReopening] = useState(false);
  const closeKey = useIdempotencyKey();
  const [reopened, setReopened] = useState(false);
  const steps = readinessSteps(readiness.data);
  const doneCount = steps.filter((step) => step.done).length;
  const range = period ? t("tipDist.range", { from: formatDay(period.start_date, language), to: formatDay(period.end_date, language) }) : "";
  const branchName = period?.branch_id ? (branches.find((branch) => branch.id === period.branch_id)?.name ?? "—") : t("common.allBranches");

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/pos/periods", label: t("periods.back") }}
        tabsLabel={t("periods.tabs")}
        header={{
          title: period ? period.name || range : "",
          subtitle: period ? <span>{period.name ? `${range} · ` : ""}<bdi>{branchName}</bdi></span> : undefined,
          status: period ? <Badge variant={PERIOD_TONE[period.status] ?? "neutral"}>{t(`periods.statuses.${period.status}`)}</Badge> : undefined,
          actions: period ? (
            <div className="flex flex-wrap gap-2">
              {canClose && !isClosed && (
                <Button disabled={!readiness.data?.ready} onClick={() => setClosing(true)}>
                  <Lock aria-hidden="true" className="size-4" />
                  {t("periods.close")}
                </Button>
              )}
              {canReopen && isClosed && (
                <Button variant="outline" onClick={() => setReopening(true)}>
                  <LockOpen aria-hidden="true" className="size-4" />
                  {t("periods.reopen")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          <>
            {isClosed && <InfoBanner tone="info" title={t("periods.closedTitle")} description={t("periods.closedHint")} />}
            {reopened && <InfoBanner tone="warning" title={t("periods.reopenWarnings")} description={t("periods.accNotReopened")} />}
          </>
        }
        tabs={[
          {
            value: "readiness",
            label: t("periods.readiness"),
            content: period && (
              isClosed ? (
                <p className="type-body-sm text-fg-secondary">{t("periods.closedNoChecks")}</p>
              ) : readiness.isPending ? (
                <Skeleton className="h-40 w-full" />
              ) : (
                <Card title={t("periods.readiness")} description={t("periods.readinessHint")} aside={<Badge variant={readiness.data?.ready ? "success" : "warning"}>{t(readiness.data?.ready ? "periods.ready" : "periods.notReady")}</Badge>}>
                  <Meter value={doneCount} max={steps.length} label={t("periods.progress", { done: doneCount, total: steps.length })} />
                  <ul className="space-y-3">
                    {steps.map((step) => (
                      <li key={step.key} className="flex items-start gap-3 type-body-sm">
                        {step.done ? <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-success" /> : <CircleDashed aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-warning" />}
                        <span className="min-w-0">
                          <span className="block font-medium text-fg">{t(`periods.steps.${step.key}`)}</span>
                          {!step.done && <span className="block text-fg-secondary">{t(`periods.steps.${step.key}Todo`, { count: step.count })}</span>}
                          {!step.done && step.key === "days" && (readiness.data?.unclosed_days ?? []).length > 0 && (
                            <span className="mt-1 flex flex-wrap gap-1">
                              {(readiness.data?.unclosed_days ?? []).slice(0, 14).map((day) => <Badge key={day} variant="neutral">{formatDay(day, language)}</Badge>)}
                            </span>
                          )}
                          {!step.done && step.key === "days" && <Link to="/pos/business-days" className="mt-1 inline-block text-brand-primary underline-offset-4 hover:underline">{t("periods.goDays")}</Link>}
                          {!step.done && step.key === "variances" && <Link to="/pos/cash-sessions" className="mt-1 inline-block text-brand-primary underline-offset-4 hover:underline">{t("periods.goDrawers")}</Link>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )
            ),
          },
          {
            value: "details",
            label: t("periods.details"),
            content: period && (
              <Card title={t("periods.details")}>
                <dl className="grid gap-4 sm:grid-cols-3">
                  <Fact label={t("periods.type")} value={t(`periods.types.${period.period_type}`)} />
                  <Fact label={t("common.branch")} value={<bdi>{branchName}</bdi>} />
                  <Fact label={t("periods.closedBy")} value={period.closed_by ? <span><bdi>{staff.nameOf(period.closed_by)}</bdi>{period.closed_at ? ` · ${formatDateTime(period.closed_at, language)}` : ""}</span> : "—"} />
                  <Fact label={t("periods.reopenedBy")} value={period.reopened_by ? <span><bdi>{staff.nameOf(period.reopened_by)}</bdi>{period.reopened_at ? ` · ${formatDateTime(period.reopened_at, language)}` : ""}</span> : "—"} />
                  <Fact label={t("periods.reopenReason")} value={<bdi>{period.reopen_reason || "—"}</bdi>} />
                </dl>
              </Card>
            ),
          },
        ]}
      />

      {closing && period && (
        <ConfirmDialog
          open
          onOpenChange={() => setClosing(false)}
          title={t("periods.closeTitle", { name: period.name || range })}
          description={t("periods.closeHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("periods.close")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            try {
              await close.mutateAsync({ id: period.id, key: closeKey.key });
            } catch (error) {
              if (!shouldKeepIdempotencyKey(error)) closeKey.renew();

              throw error;
            }

            closeKey.renew();
            setReopened(false);
            toast.success(t("periods.closed"));
          }}
          onConfirmError={showError}
        />
      )}
      {reopening && period && (
        <ReasonSheet
          title={t("periods.reopenTitle", { name: period.name || range })}
          description={t("periods.reopenHint", { min: REOPEN_MIN })}
          label={t("common.reason")}
          submitLabel={t("periods.reopen")}
          min={REOPEN_MIN}
          onClose={() => setReopening(false)}
          onSubmit={async (reason) => {
            /*
             * The accounting period is never reopened
             * with it (W3 §7): said every time.
             */
            await reopen.mutateAsync({ id: period.id, reason, key: createIdempotencyKey() });
            setReopened(true);
            toast.success(t("periods.reopened"));
          }}
        />
      )}
    </>
  );
}
