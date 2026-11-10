import {
  useState,
} from "react";

import {
  BarChart3,
  CalendarClock,
  Eye,
  Info,
  Mail,
  Pause,
  Pencil,
  Play,
  Receipt,
  Rocket,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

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
  RowActionsMenu,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  CancelSheet,
  LaunchDialog,
  ScheduleSheet,
} from "./CampaignDialogs";

import {
  CampaignSheet,
} from "./CampaignSheet";

import {
  AttributionsTab,
  MessagesTab,
  PerformanceTab,
} from "./CampaignTabs";

import {
  MKT,
  useCampaign,
  useCampaignStep,
  useDeleteCampaign,
  usePreviewCampaign,
  useTemplate,
  type Campaign,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  campaignActions,
  exclusionsOf,
  numberAt,
  textAt,
} from "./marketing-logic";

import {
  CampaignStatusBadge,
  ChannelBadge,
  Fact,
  MessagePreview,
} from "./marketing-ui";

type Sheet = "edit" | "schedule" | "launch" | "cancel" | "delete" | null;

/*
 * Recipients, who is left out and why, the
 * estimated cost against credit and budget —
 * before anything is sent. Changes nothing.
 */
function AudienceCheck({
  campaign,
}: {
  campaign: Campaign;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useMktErrorToast();
  const preview = usePreviewCampaign();
  const [result, setResult] = useState<Record<string, unknown> | null>(null);
  const recipients = numberAt(result, ["recipients", "recipients_count", "eligible"]);
  const excluded = exclusionsOf(result?.excluded ?? result?.exclusions ?? result?.excluded_by_reason);
  const cost = textAt(result, ["estimated_cost", "cost"]) ?? numberAt(result, ["estimated_cost", "cost"]);
  const credit = textAt(result, ["credit_balance", "credit"]);
  const budget = textAt(result, ["budget_remaining", "budget_left", "budget"]);
  const segments = numberAt(result, ["segments", "sms_segments"]);
  const outside = result?.outside_window === true || result?.inside_window === false;

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="type-label text-fg">{t("campaigns.checkTitle")}</h3>
          <p className="type-caption text-fg-secondary">{t("campaigns.checkHint")}</p>
        </div>
        <Button
          variant="outline"
          size="sm"
          disabled={preview.isPending}
          onClick={() => {
            void preview.mutateAsync(campaign.id).then(setResult).catch(showError);
          }}
        >
          <Eye aria-hidden="true" className="size-4" />
          {preview.isPending ? t("common.working") : t("campaigns.check")}
        </Button>
      </div>
      {result && (
        <div className="space-y-3">
          <dl className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Fact label={t("campaigns.recipients")}>{recipients === null ? "—" : recipients.toLocaleString(language)}</Fact>
            <Fact label={t("campaigns.estimatedCost")}>{cost === null ? "—" : format(cost)}{segments !== null && campaign.channel === "sms" ? ` · ${t("templates.segments", { count: segments })}` : ""}</Fact>
            <Fact label={t("campaigns.credit")}>{credit === null ? t("campaigns.unlimited") : format(credit)}</Fact>
            <Fact label={t("campaigns.budgetLeft")}>{budget === null ? "—" : format(budget)}</Fact>
          </dl>
          {excluded.length > 0 && (
            <ul className="divide-y divide-border rounded-control border border-border">
              {excluded.map((row) => (
                <li key={row.reason} className="flex items-center justify-between gap-3 px-3 py-2 type-body-sm">
                  <span className="text-fg">{t(`exclusions.${row.reason}`, { defaultValue: t("exclusions.other") })}</span>
                  <span className="tabular-nums text-fg-secondary">{row.count.toLocaleString(language)}</span>
                </li>
              ))}
            </ul>
          )}
          {outside && <InfoBanner tone="warning" title={t("campaigns.outsideWindow")} />}
        </div>
      )}
    </section>
  );
}

function Overview({
  campaign,
}: {
  campaign: Campaign;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canTemplates = useCan(MKT.templateView);
  const canCreate = useCan(MKT.campaignCreate);
  const template = useTemplate(canTemplates ? campaign.template_id : undefined);
  const locale = campaign.locale ?? (language === "en" ? "en" : "ar");
  const body = template.data ? (template.data[`body_${locale}`] ?? template.data.body_ar ?? template.data.body_en ?? "") : "";
  const subject = template.data ? (template.data[`subject_${locale}`] ?? null) : null;
  const config = campaign.audience_config ?? {};
  const audienceLine =
    campaign.audience_type === "segment"
      ? (campaign.segment_name ?? t("audience.segment"))
      : campaign.audience_type === "occasion"
        ? t("audience.occasionLine", { occasion: t(`occasions.${String(config.occasion_type ?? "birthday")}`), count: Number(config.days ?? 0) })
        : campaign.audience_type === "loyalty_expiry"
          ? t("audience.loyaltyLine", { count: Number(config.days ?? 0) })
          : t(`audience.${campaign.audience_type}`);

  return (
    <div className="space-y-4">
      <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label={t("campaigns.fields.channel")}><ChannelBadge channel={campaign.channel} /></Fact>
        <Fact label={t("campaigns.fields.fallback_channel")}>{campaign.fallback_channel ? t(`channels.${campaign.fallback_channel}`) : t("common.none")}</Fact>
        <Fact label={t("campaigns.template")}><bdi>{campaign.template_name ?? template.data?.name ?? "—"}</bdi></Fact>
        <Fact label={t("campaigns.fields.audience_type")}>{t(`audience.${campaign.audience_type}`)}</Fact>
        <Fact label={t("campaigns.audienceDetail")}><bdi>{audienceLine}</bdi></Fact>
        <Fact label={t("campaigns.fields.locale")}>{campaign.locale ? t(`locales.${campaign.locale}`) : t("campaigns.localeAuto")}</Fact>
        <Fact label={t("campaigns.scheduleAt")}>{campaign.scheduled_at ? formatDateTime(campaign.scheduled_at, language) : "—"}</Fact>
        <Fact label={t("campaigns.startedAt")}>{campaign.started_at ? formatDateTime(campaign.started_at, language) : "—"}</Fact>
        <Fact label={t("campaigns.completedAt")}>{campaign.completed_at ? formatDateTime(campaign.completed_at, language) : "—"}</Fact>
        <Fact label={t("campaigns.fields.send_window_policy")}>{t(`policies.${campaign.send_window_policy ?? "defer"}`)}</Fact>
        <Fact label={t("campaigns.fields.throttle_per_minute")}>{campaign.throttle_per_minute ?? t("campaigns.defaultValue")}</Fact>
        <Fact label={t("campaigns.fields.control_group_pct")}>{campaign.control_group_pct ? `${campaign.control_group_pct}%` : t("common.none")}</Fact>
        <Fact label={t("campaigns.fields.attribution_window_days")}>{campaign.attribution_window_days ? t("common.days", { count: campaign.attribution_window_days }) : t("campaigns.defaultValue")}</Fact>
        <Fact label={t("campaigns.fields.budget_limit")}>{campaign.budget_limit ? format(campaign.budget_limit) : t("common.none")}</Fact>
        <Fact label={t("campaigns.fields.coupon_code")}>{campaign.coupon_code ? <bdi dir="ltr">{campaign.coupon_code}</bdi> : "—"}</Fact>
        <Fact label={t("campaigns.fields.link_url")}>{campaign.link_url ? <bdi dir="ltr" className="break-all">{campaign.link_url}</bdi> : "—"}</Fact>
      </dl>

      {canCreate && (campaign.status === "draft" || campaign.status === "scheduled") && <AudienceCheck campaign={campaign} />}

      {template.data && (
        <section className="space-y-2">
          <h3 className="type-label text-fg">{t("templates.preview")}</h3>
          <MessagePreview channel={campaign.channel} subject={subject} body={body} dir={locale === "ar" ? "rtl" : "ltr"} />
        </section>
      )}
    </div>
  );
}

/*
 * ==========================================
 * CAMPAIGN — /marketing/campaigns/:id (MKT §6–§7)
 * ==========================================
 *
 * draft → scheduled → running → completed, with
 * paused / cancelled / failed. Each button shows
 * only in a state that allows it and with its
 * permission.
 */
export function CampaignDetailPage() {
  const { t } = useTranslation("restaurant/marketing");
  const navigate = useNavigate();
  const showError = useMktErrorToast();
  const { id = "" } = useParams();
  const query = useCampaign(id);
  const campaign = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const canCreate = useCan(MKT.campaignCreate);
  const canLaunch = useCan(MKT.campaignLaunch);
  const canCancel = useCan(MKT.campaignCancel);
  const canAnalytics = useCan(MKT.analyticsView);
  const canMargin = useCan(MKT.analyticsMargin);
  const step = useCampaignStep();
  const remove = useDeleteCampaign();
  const [sheet, setSheet] = useState<Sheet>(null);
  const actions = campaign ? campaignActions(campaign.status) : null;
  const started = campaign ? !["draft", "scheduled"].includes(campaign.status) : false;

  const runStep = (which: "pause" | "resume") => {
    if (!campaign) return;

    void step
      .mutateAsync({ id: campaign.id, step: which })
      .then(() => toast.success(t(which === "pause" ? "campaigns.paused" : "campaigns.resumed")))
      .catch(showError);
  };

  const menu = campaign && actions
    ? [
        ...(canCreate && actions.edit ? [{ id: "edit", label: t("common.edit"), onSelect: () => setSheet("edit") }] : []),
        ...(canLaunch && actions.schedule ? [{ id: "schedule", label: t(campaign.status === "scheduled" ? "campaigns.reschedule" : "campaigns.schedule"), onSelect: () => setSheet("schedule") }] : []),
        ...(canCancel && actions.cancel ? [{ id: "cancel", label: t("campaigns.cancelCampaign"), destructive: true, separatorBefore: true, onSelect: () => setSheet("cancel") }] : []),
        ...(canCreate && actions.remove ? [{ id: "delete", label: t("common.delete"), destructive: true, separatorBefore: !(canCancel && actions.cancel), onSelect: () => setSheet("delete") }] : []),
      ]
    : [];

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !campaign ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/marketing/campaigns", label: t("campaigns.back") }}
        header={{
          title: campaign ? <bdi>{campaign.name}</bdi> : "",
          subtitle: campaign ? t(`audience.${campaign.audience_type}`) : undefined,
          status: campaign ? <CampaignStatusBadge status={campaign.status} /> : undefined,
          actions: campaign && actions ? (
            <div className="flex flex-wrap items-center gap-2">
              {canLaunch && actions.launch && (
                <Button onClick={() => setSheet("launch")}>
                  <Rocket aria-hidden="true" className="size-4" />
                  {t("campaigns.launch")}
                </Button>
              )}
              {canLaunch && actions.pause && (
                <Button variant="outline" disabled={step.isPending} onClick={() => runStep("pause")}>
                  <Pause aria-hidden="true" className="size-4" />
                  {t("campaigns.pause")}
                </Button>
              )}
              {canLaunch && actions.resume && (
                <Button variant="outline" disabled={step.isPending} onClick={() => runStep("resume")}>
                  <Play aria-hidden="true" className="size-4" />
                  {t("campaigns.resume")}
                </Button>
              )}
              {canCreate && actions.edit && (
                <Button variant="outline" onClick={() => setSheet("edit")}>
                  <Pencil aria-hidden="true" className="size-4" />
                  {t("common.edit")}
                </Button>
              )}
              {menu.length > 0 && <RowActionsMenu items={menu} label={t("common.more")} dir={i18n.dir()} />}
            </div>
          ) : undefined,
        }}
        notices={
          campaign ? (
            <div className="space-y-3">
              {campaign.status === "paused" && <InfoBanner tone="warning" title={t("campaigns.pausedNotice")} description={campaign.pause_reason ? t(`pauseReasons.${campaign.pause_reason}`, { defaultValue: t("pauseReasons.other") }) : undefined} />}
              {campaign.status === "cancelled" && campaign.cancel_reason && <InfoBanner tone="neutral" title={t("campaigns.cancelledNotice")} description={campaign.cancel_reason} />}
              {campaign.status === "failed" && <InfoBanner tone="danger" title={t("campaigns.failedNotice")} />}
              {campaign.status === "scheduled" && campaign.scheduled_at && <InfoBanner tone="info" icon={<CalendarClock aria-hidden="true" className="size-4" />} title={t("campaigns.scheduledNotice", { date: formatDateTime(campaign.scheduled_at, i18n.resolvedLanguage ?? "en") })} />}
            </div>
          ) : undefined
        }
        tabsLabel={t("campaigns.tabsLabel")}
        tabs={[
          { value: "overview", label: t("campaigns.tabs.overview"), icon: <Info />, content: campaign ? <Overview campaign={campaign} /> : null },
          { value: "messages", label: t("campaigns.tabs.messages"), icon: <Mail />, hidden: !started, content: campaign ? <MessagesTab campaign={campaign} /> : null },
          { value: "performance", label: t("campaigns.tabs.performance"), icon: <BarChart3 />, hidden: !started || !canAnalytics, content: campaign ? <PerformanceTab campaign={campaign} /> : null },
          { value: "attributions", label: t("campaigns.tabs.attributions"), icon: <Receipt />, hidden: !started || !canMargin, content: campaign ? <AttributionsTab campaign={campaign} /> : null },
        ]}
      />

      {campaign && sheet === "edit" && <CampaignSheet campaign={campaign} onClose={() => setSheet(null)} />}
      {campaign && sheet === "schedule" && <ScheduleSheet campaign={campaign} onClose={() => setSheet(null)} />}
      {campaign && sheet === "launch" && <LaunchDialog campaign={campaign} onClose={() => setSheet(null)} />}
      {campaign && sheet === "cancel" && <CancelSheet campaign={campaign} onClose={() => setSheet(null)} />}
      {campaign && sheet === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("campaigns.deleteTitle", { name: campaign.name })}
          description={t("campaigns.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.working")}
          onConfirm={async () => {
            await remove.mutateAsync(campaign.id);
            toast.success(t("campaigns.deleted"));
            navigate("/marketing/campaigns");
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
