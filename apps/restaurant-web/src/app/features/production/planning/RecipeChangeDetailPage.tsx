import {
  useState,
} from "react";

import {
  Activity,
  BadgeCheck,
  Coins,
  FlaskConical,
  GraduationCap,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  SectionCard,
} from "@onsetway/ui";

import {
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  useRecipeName,
} from "../../recipes/recipes-common";

import {
  pct,
  qty,
  todayIso,
} from "../kit/form-logic";

import {
  Facts,
  Pill,
  RowsTable,
  SpecSheet,
} from "../kit/kit";

import {
  useRun,
} from "../kit/hooks";

import {
  PPL,
  PROPOSALS,
  ppl,
  type CostPreview,
  type ProposalDetail,
} from "./ppl-common";

import {
  SENSORY,
  decisionProblem,
  proposalActions,
  proposalTone,
  publishDateProblem,
  sensoryOverall,
  type ProposalAction,
} from "./ppl-logic";

type Sheet = Exclude<ProposalAction, "evaluateCost"> | null;

const SCORES = ["1", "2", "3", "4", "5"].map((value) => ({ value, label: value }));

/*
 * ==========================================
 * RECIPE CHANGE — /production/recipe-changes/:id (K3 §7)
 * ==========================================
 *
 * cost → trial batch → tasting → chef (→ CFO
 * when the cost moves past the threshold) →
 * training per station → publish (now or on
 * a date) → monitoring; rollback makes a new
 * version from the previous one.
 */
export function RecipeChangeDetailPage() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const { id = "" } = useParams();
  const nameOf = useRecipeName();
  const run = useRun();
  const send = ppl.useAreaSend();
  const query = ppl.useAreaQuery<ProposalDetail>(["proposal", id], `${PROPOSALS}/${id}`, {}, Boolean(id));
  const cost = ppl.useAreaQuery<CostPreview>(["proposal-cost", id], `${PROPOSALS}/${id}/cost-preview`, {}, Boolean(id));
  const perms = { manage: useCan(PPL.changeManage), chef: useCan(PPL.approveChef), cfo: useCan(PPL.approveCfo), publish: useCan(PPL.publish), rollback: useCan(PPL.rollback) };
  const [sheet, setSheet] = useState<Sheet>(null);
  const [voiding, setVoiding] = useState<string | null>(null);
  const publishKey = useIdempotencyKey();
  const proposal = query.data;
  const actions = proposal ? proposalActions(proposal.status, perms) : [];
  const path = `${PROPOSALS}/${id}`;
  const close = () => setSheet(null);
  const preview = cost.data ?? proposal?.cost ?? null;
  const trials = proposal?.trial_batches ?? [];
  const evaluated = new Set((proposal?.sensory_evaluations ?? []).map((row) => row.trial_batch_id));

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : toApiError(query.error).status === 404 ? "notFound" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/production/recipe-changes", label: t("changes.back") }}
        header={{
          title: proposal ? <bdi>{nameOf(proposal)}</bdi> : "",
          subtitle: proposal ? (
            <span className="flex flex-wrap items-center gap-2">
              <Pill tone={proposalTone(proposal.status)}>{t(`changes.statuses.${proposal.status}`)}</Pill>
              {proposal.proposed_version_no && <span>{t("changes.versionNo", { no: proposal.proposed_version_no })}</span>}
              {proposal.effective_date && <span>{t("changes.effective", { date: formatDate(proposal.effective_date, language) })}</span>}
            </span>
          ) : undefined,
          actions: (
            <span className="flex flex-wrap gap-2">
              {actions.map((action) => (
                <Button
                  key={action}
                  size="sm"
                  variant={action === "cancel" || action === "rollback" ? "outline" : "primary"}
                  disabled={send.isPending}
                  onClick={() => {
                    if (action === "evaluateCost") void run(() => send.mutateAsync({ path: `${path}/actions/evaluate-cost` }));
                    else setSheet(action);
                  }}
                >
                  {t(`changes.actions.${action}`)}
                </Button>
              ))}
            </span>
          ),
        }}
        notices={
          proposal?.warnings?.length ? (
            <div className="space-y-2">
              {proposal.warnings.map((code) => (
                <InfoBanner
                  key={code}
                  tone="warning"
                  title={t(`changes.warnings.${code}`, { defaultValue: t("orders.warnings.other") })}
                />
              ))}
            </div>
          ) : undefined
        }
        tabsLabel={t("changes.tabs")}
        tabs={[
          {
            value: "cost",
            label: t("changes.cost"),
            icon: <Coins />,
            content: proposal ? (
              <div className="space-y-5">
                {proposal.rationale && (
                  <SectionCard title={t("changes.rationale")}>
                    <p className="type-body text-fg">{proposal.rationale}</p>
                    {proposal.yield_impact_note && <p className="mt-2 type-body-sm text-fg-secondary">{proposal.yield_impact_note}</p>}
                  </SectionCard>
                )}
                <SectionCard title={t("changes.cost")}>
                  {preview ? (
                    <div className="space-y-4">
                      <Facts
                        items={[
                          [t("changes.costCurrent"), qty(preview.cost_current)],
                          [t("changes.costProposed"), qty(preview.cost_proposed)],
                          [t("changes.delta"), pct(preview.delta_pct)],
                          [t("changes.cfoRequired"), preview.cfo_required ? t("kit.yes") : t("kit.no")],
                        ]}
                      />
                      {(preview.margin_impact ?? []).length > 0 && (
                        <RowsTable
                          rows={preview.margin_impact ?? []}
                          rowKey={(row) => row.channel}
                          columns={[
                            { key: "channel", label: t("changes.channel"), render: (row) => t(`changes.channels.${row.channel}`, { defaultValue: row.channel }) },
                            { key: "now", label: t("changes.foodCostNow"), end: true, render: (row) => <bdi dir="ltr">{pct(row.food_cost_pct_current)}</bdi> },
                            { key: "next", label: t("changes.foodCostNext"), end: true, render: (row) => <bdi dir="ltr">{pct(row.food_cost_pct_proposed)}</bdi> },
                          ]}
                        />
                      )}
                    </div>
                  ) : (
                    <p className="type-body-sm text-fg-secondary">{t("changes.noCost")}</p>
                  )}
                </SectionCard>
              </div>
            ) : null,
          },
          {
            value: "trials",
            label: t("changes.trials"),
            icon: <FlaskConical />,
            count: trials.length,
            content: proposal ? (
              <div className="space-y-5">
                {trials.length ? (
                  <RowsTable
                    rows={trials}
                    rowKey={(row) => row.id}
                    columns={[
                      { key: "date", label: t("plans.day"), render: (row) => (row.batch_date ? formatDate(row.batch_date, language) : "—") },
                      { key: "qty", label: t("pick.qty"), end: true, render: (row) => <bdi dir="ltr">{qty(row.quantity)}</bdi> },
                      { key: "yield", label: t("orders.yield"), end: true, render: (row) => <bdi dir="ltr">{pct(row.yield_pct)}</bdi> },
                      { key: "cost", label: t("changes.costTotal"), end: true, render: (row) => <bdi dir="ltr">{qty(row.cost_total)}</bdi> },
                      { key: "outcome", label: t("changes.outcome"), render: (row) => <Pill tone={row.outcome === "acceptable" ? "success" : row.outcome === "failed" ? "danger" : "warning"}>{t(`changes.outcomes.${row.outcome}`, { defaultValue: row.outcome })}</Pill> },
                      { key: "tasted", label: t("changes.sensory"), render: (row) => (evaluated.has(row.id) ? t("kit.yes") : "—") },
                    ]}
                  />
                ) : (
                  <p className="type-body-sm text-fg-secondary">{t("changes.noTrials")}</p>
                )}
                {(proposal.sensory_evaluations ?? []).length > 0 && (
                  <SectionCard title={t("changes.sensory")}>
                    <ul className="space-y-2">
                      {(proposal.sensory_evaluations ?? []).map((row) => (
                        <li
                          key={row.id}
                          className="flex flex-wrap items-center gap-2 type-body-sm"
                        >
                          <Pill tone={row.passed ? "success" : "danger"}>{row.passed ? t("changes.passed") : t("changes.failed")}</Pill>
                          <span>{t("changes.overall", { score: row.overall ?? "—" })}</span>
                          {row.comments && <span className="text-fg-secondary">{row.comments}</span>}
                        </li>
                      ))}
                    </ul>
                  </SectionCard>
                )}
              </div>
            ) : null,
          },
          {
            value: "approvals",
            label: t("changes.approvals"),
            icon: <BadgeCheck />,
            content: (
              (proposal?.approvals ?? []).length ? (
                <ul className="space-y-3">
                  {(proposal?.approvals ?? []).map((row, index) => (
                    <li
                      key={index}
                      className="rounded-card border border-border p-3"
                    >
                      <p className="type-body-sm font-semibold text-fg">
                        {t(`changes.levels.${row.level}`)} · {t(`changes.decisions.${row.decision}`, { defaultValue: row.decision })}
                      </p>
                      <p className="type-caption text-fg-secondary">{[row.by_name, row.at ? formatDateTime(row.at, language) : null].filter(Boolean).join(" · ")}</p>
                      {row.note && <p className="type-body-sm text-fg">{row.note}</p>}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="type-body-sm text-fg-secondary">{t("changes.noApprovals")}</p>
              )
            ),
          },
          {
            value: "training",
            label: t("changes.training"),
            icon: <GraduationCap />,
            content: proposal ? (
              <div className="space-y-4">
                {proposal.training_gate && proposal.training_gate.ok === false && <InfoBanner tone="warning" title={t("changes.trainingMissing", { stations: (proposal.training_gate.missing_station_names ?? []).join("، ") || "—" })} />}
                {(proposal.training_sessions ?? []).length ? (
                  <RowsTable
                    rows={proposal.training_sessions ?? []}
                    rowKey={(row) => row.id}
                    columns={[
                      { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
                      { key: "date", label: t("plans.day"), render: (row) => (row.session_date ? formatDate(row.session_date, language) : "—") },
                      { key: "count", label: t("changes.attendees"), end: true, render: (row) => row.attendee_count ?? "—" },
                      { key: "ready", label: t("changes.readiness"), end: true, render: (row) => <bdi dir="ltr">{pct(row.readiness_pct)}</bdi> },
                      {
                        key: "state",
                        label: t("orders.status"),
                        render: (row) =>
                          row.voided_at ? (
                            <Pill tone="neutral">{t("changes.voided")}</Pill>
                          ) : perms.manage ? (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setVoiding(row.id)}
                            >
                              {t("changes.void")}
                            </Button>
                          ) : null,
                      },
                    ]}
                  />
                ) : (
                  <p className="type-body-sm text-fg-secondary">{t("changes.noTraining")}</p>
                )}
              </div>
            ) : null,
          },
          {
            value: "monitoring",
            label: t("changes.monitoring"),
            icon: <Activity />,
            hidden: !proposal?.monitoring,
            content: proposal?.monitoring ? (
              <Facts
                items={[
                  [t("orders.status"), t(`changes.monitorStatuses.${proposal.monitoring.status ?? "active"}`, { defaultValue: proposal.monitoring.status ?? "" })],
                  [t("changes.monitorDays"), String(proposal.monitoring.days ?? "—")],
                  [t("changes.monitorEnds"), proposal.monitoring.ends_on ? formatDate(proposal.monitoring.ends_on, language) : "—"],
                  [t("orders.variance"), pct(proposal.monitoring.deviation_pct)],
                ]}
              />
            ) : null,
          },
        ]}
      />

      {proposal && sheet === "trial" && (
        <SpecSheet
          title={t("changes.actions.trial")}
          initial={{ batch_date: todayIso(), outcome: "acceptable" }}
          specs={[
            { key: "batch_date", label: t("plans.day"), kind: "date" },
            { key: "quantity", label: t("pick.qty"), kind: "number", required: true, min: 0.0001 },
            { key: "yield_pct", label: t("orders.yield"), kind: "number", min: 0 },
            { key: "cost_total", label: t("changes.costTotal"), kind: "number", min: 0 },
            { key: "outcome", label: t("changes.outcome"), kind: "select", required: true, options: (["acceptable", "needs_adjustment", "failed"] as const).map((value) => ({ value, label: t(`changes.outcomes.${value}`) })) },
            { key: "notes", label: t("orders.notes"), kind: "textarea" },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${path}/trial-batches`,
              body: {
                ...(values.batch_date ? { batch_date: values.batch_date } : {}),
                quantity: Number(values.quantity.replace(",", ".")),
                ...(values.yield_pct ? { yield_pct: Number(values.yield_pct.replace(",", ".")) } : {}),
                ...(values.cost_total ? { cost_total: Number(values.cost_total.replace(",", ".")) } : {}),
                outcome: values.outcome,
                ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
              },
            })
          }
          onOpenChange={close}
        />
      )}
      {proposal && sheet === "sensory" && (
        <SpecSheet
          title={t("changes.actions.sensory")}
          description={t("changes.sensoryHint")}
          initial={{ trial_batch_id: trials.find((row) => !evaluated.has(row.id))?.id ?? "", ...Object.fromEntries(SENSORY.map((key) => [key, "4"])) }}
          specs={[
            { key: "trial_batch_id", label: t("changes.trial"), kind: "select", required: true, options: trials.filter((row) => !evaluated.has(row.id)).map((row) => ({ value: row.id, label: `${row.batch_date ? formatDate(row.batch_date, language) : ""} · ${qty(row.quantity)}` })) },
            ...SENSORY.map((key) => ({ key, label: t(`changes.scores.${key}`), kind: "select" as const, required: true, options: SCORES })),
            { key: "comments", label: t("changes.comments"), kind: "textarea" },
          ]}
          extra={(values) => <p className="type-body-sm text-fg">{t("changes.overall", { score: sensoryOverall(Object.fromEntries(SENSORY.map((key) => [key, Number(values[key] || 0)])) as Record<(typeof SENSORY)[number], number>) })}</p>}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${path}/sensory-evaluations`,
              body: { trial_batch_id: values.trial_batch_id, scores: Object.fromEntries(SENSORY.map((key) => [key, Number(values[key])])), ...(values.comments?.trim() ? { comments: values.comments.trim() } : {}) },
            })
          }
          onOpenChange={close}
        />
      )}
      {proposal && (sheet === "chef" || sheet === "cfo") && (
        <SpecSheet
          title={t(`changes.actions.${sheet}`)}
          initial={{ decision: "approved" }}
          specs={[
            { key: "decision", label: t("changes.decision"), kind: "select", required: true, options: (["approved", "rejected"] as const).map((value) => ({ value, label: t(`changes.decisions.${value}`) })) },
            { key: "note", label: t("changes.note"), kind: "textarea", hint: t("changes.noteHint"), requiredWhen: (values) => decisionProblem(values.decision ?? "", "") !== null },
          ]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/approvals/${sheet}`, body: { decision: values.decision, note: values.note?.trim() ?? "" } })}
          onOpenChange={close}
        />
      )}
      {proposal && sheet === "training" && (
        <SpecSheet
          title={t("changes.actions.training")}
          initial={{ session_date: todayIso() }}
          specs={[
            { key: "station_id", label: t("orders.station"), kind: "station" },
            { key: "session_date", label: t("plans.day"), kind: "date" },
            { key: "trainer_id", label: t("changes.trainer"), kind: "user" },
            { key: "attendee_count", label: t("changes.attendees"), kind: "int", required: true, min: 1 },
            { key: "readiness_pct", label: t("changes.readiness"), kind: "number", required: true, min: 0, max: 100 },
            { key: "notes", label: t("orders.notes"), kind: "textarea" },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${path}/training-sessions`,
              body: {
                ...(values.station_id ? { station_id: values.station_id } : {}),
                ...(values.session_date ? { session_date: values.session_date } : {}),
                ...(values.trainer_id ? { trainer_id: values.trainer_id } : {}),
                attendee_count: Number(values.attendee_count),
                readiness_pct: Number(values.readiness_pct.replace(",", ".")),
                ...(values.notes?.trim() ? { notes: values.notes.trim() } : {}),
              },
            })
          }
          onOpenChange={close}
        />
      )}
      {proposal && voiding && (
        <SpecSheet
          title={t("changes.void")}
          destructive
          submitLabel={t("changes.void")}
          specs={[{ key: "reason", label: t("kit.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/training-sessions/${voiding}/void`, body: { reason: values.reason.trim() } })}
          onOpenChange={() => setVoiding(null)}
        />
      )}
      {proposal && sheet === "publish" && (
        <SpecSheet
          title={t("changes.actions.publish")}
          description={t("changes.publishHint")}
          submitLabel={t("changes.actions.publish")}
          specs={[{ key: "effective_date", label: t("changes.effectiveDate"), kind: "date", hint: t("changes.effectiveHint"), minDate: todayIso() }]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/actions/publish`, key: publishKey.key, body: values.effective_date && !publishDateProblem(values.effective_date, todayIso()) ? { effective_date: values.effective_date } : {} }).catch((failure: unknown) => { publishKey.renewAfter(failure); throw failure; })}
          onOpenChange={close}
        />
      )}
      {proposal && (sheet === "rollback" || sheet === "cancel") && (
        <SpecSheet
          title={t(`changes.actions.${sheet}`)}
          description={sheet === "rollback" ? t("changes.rollbackHint") : undefined}
          destructive
          submitLabel={t(`changes.actions.${sheet}`)}
          specs={[{ key: "reason", label: t("kit.reason"), kind: "textarea", required: true, minLength: 3 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/actions/${sheet}`, body: { reason: values.reason.trim() } })}
          onOpenChange={close}
        />
      )}
      {proposal && sheet === "extend" && (
        <SpecSheet
          title={t("changes.actions.extend")}
          description={t("changes.extendHint")}
          specs={[{ key: "days", label: t("changes.monitorDays"), kind: "int", required: true, min: 1, max: 30 }]}
          onSubmit={(values) => send.mutateAsync({ path: `${path}/monitoring/extend`, body: { days: Number(values.days) } })}
          onOpenChange={close}
        />
      )}
    </>
  );
}
