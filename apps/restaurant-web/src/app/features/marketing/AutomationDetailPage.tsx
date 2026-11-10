import {
  useState,
} from "react";

import {
  FlaskConical,
  Info,
  ListChecks,
  Pencil,
  Play,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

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
  Skeleton,
  Switch,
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
  AutomationSheet,
} from "./AutomationSheet";

import {
  MKT,
  useActivateAutomation,
  useAutomation,
  useEnrollments,
  useRunAutomation,
  useSimulateAutomation,
  type Automation,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  useTriggerLine,
} from "./marketing-hooks";

import {
  ENROLLMENT_STATES,
  ENROLLMENT_TONE,
  numberAt,
} from "./marketing-logic";

import {
  ChannelBadge,
  EmptyLine,
  Fact,
  FilterSelect,
  TablePager,
  TableScroll,
} from "./marketing-ui";

const LIMIT = 50;

function Enrollments({
  automation,
}: {
  automation: Automation;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const [state, setState] = useState("");
  const [page, setPage] = useState(1);
  const query = useEnrollments(automation.id, { state: state || undefined, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <div className="space-y-4">
      <FilterSelect
        label={t("enrollments.state")}
        value={state}
        onChange={(value) => {
          setState(value);
          setPage(1);
        }}
        options={ENROLLMENT_STATES.map((item) => ({ value: item, label: t(`enrollmentState.${item}`) }))}
        allLabel={t("common.allStates")}
      />
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("enrollments.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("messages.customer")}</TableHead>
                <TableHead>{t("enrollments.state")}</TableHead>
                <TableHead>{t("enrollments.scheduledFor")}</TableHead>
                <TableHead>{t("messages.sentAt")}</TableHead>
                <TableHead>{t("enrollments.why")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const why = row.skip_reason ?? row.reason;

                return (
                  <TableRow key={row.id}>
                    <TableCell><bdi>{row.customer_name || t("messages.unknownCustomer")}</bdi></TableCell>
                    <TableCell><Badge variant={ENROLLMENT_TONE[row.state] ?? "neutral"}>{t(`enrollmentState.${row.state}`)}</Badge></TableCell>
                    <TableCell>{row.scheduled_for ? formatDateTime(row.scheduled_for, language) : "—"}</TableCell>
                    <TableCell>{row.sent_at ? formatDateTime(row.sent_at, language) : "—"}</TableCell>
                    <TableCell className="type-caption text-fg-secondary">{why ? t(`exclusions.${why}`, { defaultValue: t("exclusions.other") }) : "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {query.data && <TablePager page={page} total={query.data.total} limit={LIMIT} onPage={setPage} />}
    </div>
  );
}

function Overview({
  automation,
}: {
  automation: Automation;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const triggerLine = useTriggerLine();
  const showError = useMktErrorToast();
  const canManage = useCan(MKT.automationManage);
  const simulate = useSimulateAutomation();
  const [would, setWould] = useState<number | null>(null);

  return (
    <div className="space-y-4">
      <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-3">
        <Fact label={t("automations.fields.trigger_type")}>{triggerLine(automation)}</Fact>
        <Fact label={t("campaigns.fields.channel")}><ChannelBadge channel={automation.channel} /></Fact>
        <Fact label={t("campaigns.fields.fallback_channel")}>{automation.fallback_channel ? t(`channels.${automation.fallback_channel}`) : t("common.none")}</Fact>
        <Fact label={t("campaigns.template")}><bdi>{automation.template_name ?? "—"}</bdi></Fact>
        <Fact label={t("campaigns.fields.locale")}>{automation.locale ? t(`locales.${automation.locale}`) : t("campaigns.localeAuto")}</Fact>
        <Fact label={t("automations.fields.delay_minutes")}>{automation.delay_minutes ? t("common.minutes", { count: automation.delay_minutes }) : t("automations.noDelay")}</Fact>
        <Fact label={t("automations.fields.cooldown_days")}>{automation.cooldown_days ? t("common.days", { count: automation.cooldown_days }) : t("common.none")}</Fact>
        <Fact label={t("campaigns.fields.coupon_code")}>{automation.coupon_code ? <bdi dir="ltr">{automation.coupon_code}</bdi> : "—"}</Fact>
        <Fact label={t("automations.lastRun")}>{automation.last_run_at ? formatDateTime(automation.last_run_at, language) : "—"}</Fact>
      </dl>

      {canManage && (
        <section className="space-y-3 rounded-card border border-border bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="type-label text-fg">{t("automations.simulateTitle")}</h3>
              <p className="type-caption text-fg-secondary">{t("automations.simulateHint")}</p>
            </div>
            <Button
              variant="outline"
              size="sm"
              disabled={simulate.isPending}
              onClick={() => {
                void simulate
                  .mutateAsync(automation.id)
                  .then((data) => setWould(numberAt(data, ["wouldEnrollCount", "would_enroll_count", "count"]) ?? 0))
                  .catch(showError);
              }}
            >
              <FlaskConical aria-hidden="true" className="size-4" />
              {simulate.isPending ? t("common.working") : t("automations.simulate")}
            </Button>
          </div>
          {would !== null && <InfoBanner tone="info" title={t("automations.wouldEnroll", { count: would })} />}
        </section>
      )}
    </div>
  );
}

/*
 * ==========================================
 * AUTOMATION — /marketing/automations/:id (MKT §8)
 * ==========================================
 *
 * Once per occasion per year and per cool-down;
 * customers without consent, blocked, without a
 * destination or in cool-down are logged as
 * skipped before scheduling.
 */
export function AutomationDetailPage() {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const { id = "" } = useParams();
  const query = useAutomation(id);
  const automation = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const canManage = useCan(MKT.automationManage);
  const canActivate = useCan(MKT.automationActivate);
  const activate = useActivateAutomation();
  const run = useRunAutomation();
  const [sheet, setSheet] = useState<"edit" | "run" | null>(null);

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !automation ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/marketing/automations", label: t("automations.back") }}
        header={{
          title: automation ? <bdi>{automation.name}</bdi> : "",
          subtitle: automation ? t(`triggers.${automation.trigger_type}`) : undefined,
          status: automation ? <Badge variant={automation.is_active ? "success" : "neutral"}>{t(automation.is_active ? "automations.on" : "automations.off")}</Badge> : undefined,
          actions: automation ? (
            <div className="flex flex-wrap items-center gap-2">
              {canActivate && (
                <label className="flex items-center gap-2 rounded-control border border-border px-3 py-1.5 type-body-sm text-fg">
                  <span>{t("automations.active")}</span>
                  <Switch
                    checked={automation.is_active}
                    disabled={activate.isPending}
                    onCheckedChange={(active) => {
                      void activate
                        .mutateAsync({ id: automation.id, active })
                        .then(() => toast.success(t(active ? "automations.turnedOn" : "automations.turnedOff")))
                        .catch(showError);
                    }}
                  />
                </label>
              )}
              {canActivate && automation.is_active && (
                <Button variant="outline" onClick={() => setSheet("run")}>
                  <Play aria-hidden="true" className="size-4" />
                  {t("automations.run")}
                </Button>
              )}
              {canManage && (
                <Button variant="outline" onClick={() => setSheet("edit")}>
                  <Pencil aria-hidden="true" className="size-4" />
                  {t("common.edit")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        tabsLabel={t("automations.tabsLabel")}
        tabs={[
          { value: "overview", label: t("campaigns.tabs.overview"), icon: <Info />, content: automation ? <Overview automation={automation} /> : null },
          { value: "enrollments", label: t("automations.enrollments"), icon: <ListChecks />, content: automation ? <Enrollments automation={automation} /> : null },
        ]}
      />

      {automation && sheet === "edit" && <AutomationSheet automation={automation} onClose={() => setSheet(null)} />}
      {automation && sheet === "run" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("automations.runTitle")}
          description={t("automations.runHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("automations.run")}
          confirmLoadingLabel={t("common.working")}
          confirmVariant="primary"
          onConfirm={async () => {
            const result = await run.mutateAsync(automation.id);
            const enrolled = numberAt(result, ["enrolled", "scheduled", "count"]);

            toast.success(t("automations.ran"), enrolled !== null ? { description: t("automations.ranDetail", { count: enrolled }) } : undefined);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
