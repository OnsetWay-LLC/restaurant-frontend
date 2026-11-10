import {
  useState,
} from "react";

import {
  BellOff,
  Coins,
  MapPinned,
  Navigation,
  ShieldCheck,
  UserCheck,
  UsersRound,
  WalletCards,
} from "lucide-react";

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
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useMoney,
} from "../../lib/money";

import {
  Section,
} from "../menu/menu-ui";

import {
  useGeoReadiness,
  useGeoReport,
  usePings,
  type ReportFilters,
} from "./geo-common";

import {
  percentText,
  PING_RESULTS,
  PURPOSES,
  readReadiness,
  readReport,
} from "./geo-logic";

import {
  CheckList,
} from "./geo-ui";

import {
  EmptyLine,
  TablePager,
  TableScroll,
} from "./marketing-ui";

const ALL = "all";
const LIMIT = 20;

function ReadinessSection() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useGeoReadiness();

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-40 w-full" />;

  const data = readReadiness(query.data, language);
  const tone = data.level === "ready" ? "success" : data.level === "ready_with_warnings" ? "warning" : "danger";

  return (
    <Section title={t("geo.readiness.title")} description={data.explanation || t("geo.readiness.hint")} aside={<Badge variant={tone}>{t(`geo.readiness.levels.${data.level}`)}</Badge>}>
      <div className="flex flex-wrap gap-2">
        {(["subscription", "walletPasses", "paidMessages"] as const).map((flag) => (
          <Badge key={flag} variant={data.flags[flag] ? "success" : "neutral"}>{t(`geo.readiness.flags.${flag}`)}</Badge>
        ))}
      </div>
      {data.nextSteps.length > 0 && (
        <div className="space-y-1 rounded-card bg-surface-muted p-3">
          <p className="type-label text-fg">{t("geo.readiness.nextSteps")}</p>
          <ol className="list-decimal space-y-1 ps-5 type-body-sm text-fg">
            {data.nextSteps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        {data.groups.map((group) => (
          <div key={group.key} className="space-y-1 rounded-card border border-border p-3">
            <p className="flex items-center gap-2 type-label text-fg">
              {t(`geo.readiness.groups.${group.key}`, { defaultValue: group.key.replace(/_/g, " ") })}
              {group.ready !== null && <Badge variant={group.ready ? "success" : "warning"}>{t(group.ready ? "geo.readiness.ready" : "geo.readiness.notReady")}</Badge>}
            </p>
            <CheckList items={group.items} />
          </div>
        ))}
      </div>
    </Section>
  );
}

function ReportSection({
  filters,
}: {
  filters: ReportFilters;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const { format } = useMoney();
  const language = i18n.resolvedLanguage ?? "en";
  const query = useGeoReport(filters);

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-60 w-full" />;

  const data = readReport(query.data);
  const number = (value: number) => value.toLocaleString(language);
  const pingTotal = Object.values(data.pings.byResult).reduce((sum, count) => sum + (count ?? 0), 0);

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={<UsersRound aria-hidden="true" />} label={t("geo.report.subscribers")} value={number(data.subscribers.total)} />
        <StatTile icon={<UserCheck aria-hidden="true" />} label={t("geo.report.verified")} value={number(data.subscribers.verified)} />
        <StatTile icon={<MapPinned aria-hidden="true" />} label={t("geo.report.optInRate")} value={percentText(data.subscribers.optInRate)} valueDir="ltr" />
        <StatTile icon={<Coins aria-hidden="true" />} label={t("geo.report.cost")} value={data.estimatedCost ? format(data.estimatedCost) : "—"} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t("geo.report.consents")} description={t("geo.report.newInPeriod", { count: data.subscribers.newInPeriod })}>
          <ul className="divide-y divide-border">
            {PURPOSES.map((purpose) => (
              <li key={purpose} className="flex items-center justify-between gap-2 py-2 type-body-sm text-fg">
                <span>{t(`geo.purposes.${purpose}`)}</span>
                <span className="tabular-nums">{number(data.subscribers.consents[purpose] ?? 0)}</span>
              </li>
            ))}
          </ul>
          <p className="type-caption text-fg-secondary">{t("geo.report.linked", { count: data.subscribers.linked })}</p>
        </Section>

        <Section title={t("geo.report.pings")} description={t("geo.report.uniquePings", { count: data.pings.unique })}>
          <ul className="divide-y divide-border">
            {PING_RESULTS.map((result) => (
              <li key={result} className="flex items-center justify-between gap-2 py-2 type-body-sm text-fg">
                <span>{t(`geo.pingResults.${result}`)}</span>
                <span className="tabular-nums">{number(data.pings.byResult[result] ?? 0)}</span>
              </li>
            ))}
          </ul>
          <p className="type-caption text-fg-secondary">{t("geo.report.pingTotal", { count: pingTotal })}</p>
        </Section>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Section title={t("geo.report.offers")}>
          {data.offers.length === 0 ? (
            <EmptyLine>{t("geo.report.noOffers")}</EmptyLine>
          ) : (
            <TableScroll>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("geo.report.offer")}</TableHead>
                    <TableHead className="text-end">{t("geo.report.events")}</TableHead>
                    <TableHead className="text-end">{t("channels.sms")}</TableHead>
                    <TableHead className="text-end">{t("channels.whatsapp")}</TableHead>
                    <TableHead className="text-end">{t("geo.report.failed")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.offers.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell><bdi>{row.name || "—"}</bdi></TableCell>
                      <TableCell className="text-end tabular-nums">{number(row.events)}</TableCell>
                      <TableCell className="text-end tabular-nums">{number(row.sms)}</TableCell>
                      <TableCell className="text-end tabular-nums">{number(row.whatsapp)}</TableCell>
                      <TableCell className="text-end tabular-nums">{number(row.failed)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableScroll>
          )}
        </Section>

        <Section title={t("geo.report.passes")}>
          {data.passes.length === 0 ? (
            <EmptyLine>{t("geo.report.noPasses")}</EmptyLine>
          ) : (
            <ul className="divide-y divide-border">
              {data.passes.map((row) => (
                <li key={`${row.platform}-${row.mode}`} className="flex items-center justify-between gap-2 py-2 type-body-sm text-fg">
                  <span className="flex items-center gap-2">
                    <WalletCards aria-hidden="true" className="size-4 text-fg-secondary" />
                    {t(`geo.wallet.kinds.${row.platform}`)}
                    {(row.mode === "real" || row.mode === "mock") && <Badge variant={row.mode === "real" ? "success" : "warning"}>{t(`geo.wallet.modes.${row.mode}`)}</Badge>}
                  </span>
                  <span className="tabular-nums">{number(row.count)}</span>
                </li>
              ))}
            </ul>
          )}
          {Object.keys(data.subscribers.optOuts).length > 0 && (
            <div className="space-y-1 pt-2">
              <p className="flex items-center gap-2 type-label text-fg">
                <BellOff aria-hidden="true" className="size-4 text-fg-secondary" />
                {t("geo.report.optOuts")}
              </p>
              <ul className="space-y-1">
                {Object.entries(data.subscribers.optOuts).map(([source, count]) => (
                  <li key={source} className="flex items-center justify-between gap-2 type-body-sm text-fg">
                    <span>{t(`geo.subscribers.sources.${source}`, { defaultValue: source.replace(/_/g, " ") })}</span>
                    <span className="tabular-nums">{number(count)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Section>
      </div>
    </div>
  );
}

/*
 * Ping log (#42): distance, accuracy and result
 * only — never coordinates.
 */
function PingsSection({
  filters,
}: {
  filters: ReportFilters;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { branches } = useBranchContext();
  const [result, setResult] = useState(ALL);
  const [page, setPage] = useState(1);
  const query = usePings({ ...filters, result: result === ALL ? undefined : result, page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const branchName = (id: string | null | undefined, fallback?: string | null) => fallback || (id ? (branches.find((branch) => branch.id === id)?.name ?? "—") : "—");

  return (
    <Section
      title={t("geo.pings.title")}
      description={t("geo.pings.description")}
      aside={
        <Select
          aria-label={t("geo.pings.result")}
          dir={i18n.dir()}
          value={result}
          onValueChange={(value) => {
            setResult(value);
            setPage(1);
          }}
          options={[{ value: ALL, label: t("geo.pings.anyResult") }, ...PING_RESULTS.map((value) => ({ value, label: t(`geo.pingResults.${value}`) }))]}
        />
      }
    >
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-32 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("geo.pings.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("geo.pings.when")}</TableHead>
                <TableHead>{t("geo.offers.branch")}</TableHead>
                <TableHead>{t("geo.pings.result")}</TableHead>
                <TableHead className="text-end">{t("geo.pings.distance")}</TableHead>
                <TableHead className="text-end">{t("geo.pings.accuracy")}</TableHead>
                <TableHead>{t("geo.report.offer")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.id ?? `ping-${index}`}>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                  <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                  <TableCell><Badge variant={row.result === "offer" ? "success" : "neutral"}>{t(`geo.pingResults.${row.result}`, { defaultValue: "—" })}</Badge></TableCell>
                  <TableCell className="text-end tabular-nums">{row.distance_m === null || row.distance_m === undefined ? "—" : t("geo.meters", { count: Math.round(row.distance_m) })}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.accuracy_m === null || row.accuracy_m === undefined ? "—" : t("geo.meters", { count: Math.round(row.accuracy_m) })}</TableCell>
                  <TableCell><bdi>{row.offer_name || "—"}</bdi></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <TablePager page={page} total={query.data?.total ?? 0} limit={LIMIT} onPage={setPage} />
    </Section>
  );
}

/*
 * ==========================================
 * GEO MARKETING — /marketing/geo (N2 §0, §5.5 + G1 §3)
 * ==========================================
 *
 * Is it ready, who signed up, what nearby
 * guests got. The server never knows where the
 * phone is: only the wallet pass (the phone
 * decides) or the app's own ping.
 */
export function GeoOverviewPage() {
  const { t } = useTranslation("restaurant/marketing");
  const { branches } = useBranchContext();
  const [filters, setFilters] = useState<ReportFilters>({});

  return (
    <section className="space-y-5">
      <PageHeader title={t("geo.overview.title")} description={t("geo.overview.description")} />
      <ReadinessSection />

      <div className="flex flex-wrap items-end gap-3">
        <FormField id="geo-report-from" label={t("common.from")}>
          <Input id="geo-report-from" type="date" dir="ltr" value={filters.from ?? ""} max={filters.to} onChange={(event) => setFilters({ ...filters, from: event.target.value || undefined })} />
        </FormField>
        <FormField id="geo-report-to" label={t("common.to")}>
          <Input id="geo-report-to" type="date" dir="ltr" value={filters.to ?? ""} min={filters.from} onChange={(event) => setFilters({ ...filters, to: event.target.value || undefined })} />
        </FormField>
        <FormField id="geo-report-branch" label={t("geo.offers.branch")}>
          <Select
            aria-label={t("geo.offers.branch")}
            dir={i18n.dir()}
            value={filters.branch_id ?? ALL}
            onValueChange={(value) => setFilters({ ...filters, branch_id: value === ALL ? undefined : value })}
            options={[{ value: ALL, label: t("geo.offers.allBranches") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
        </FormField>
        <p className="flex items-center gap-1.5 pb-2 type-caption text-fg-secondary">
          <ShieldCheck aria-hidden="true" className="size-4" />
          {t("geo.overview.defaultRange")}
        </p>
      </div>
      <ReportSection filters={filters} />
      <PingsSection filters={filters} />
      <p className="flex items-start gap-2 type-caption text-fg-secondary">
        <Navigation aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        {t("geo.overview.privacy")}
      </p>
    </section>
  );
}
