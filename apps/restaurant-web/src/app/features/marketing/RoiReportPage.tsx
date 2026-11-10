import {
  useState,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  useRoiReport,
} from "./marketing-common";

import {
  useChannelOptions,
} from "./marketing-hooks";

import {
  monthOf,
  monthRange,
  numberAt,
  percentOf,
  textAt,
} from "./marketing-logic";

import {
  EmptyLine,
  FilterSelect,
  TableScroll,
} from "./marketing-ui";

/*
 * ==========================================
 * ROI — /marketing/roi (MKT §7)
 * ==========================================
 *
 * Revenue credited to each campaign against
 * what it cost. Margin and ROI stay empty until
 * the cost of goods is linked from inventory.
 */
export function RoiReportPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const channelOptions = useChannelOptions();
  const [range, setRange] = useState(() => monthRange(monthOf(new Date())));
  const [channel, setChannel] = useState("");
  const query = useRoiReport({ ...range, channel: channel || undefined });
  const rows = query.data?.items ?? [];
  const totals = query.data?.totals ?? null;
  const roiText = (value: unknown) => {
    const number = typeof value === "number" ? value : typeof value === "string" && value.trim() ? Number(value) : null;

    return number === null || !Number.isFinite(number) ? "—" : percentOf(number, 1, language);
  };

  return (
    <section className="space-y-5">
      <PageHeader title={t("roi.title")} description={t("roi.description")} />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField id="mkt-roi-from" label={t("common.from")}>
          <Input id="mkt-roi-from" type="date" dir="ltr" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} />
        </FormField>
        <FormField id="mkt-roi-to" label={t("common.to")}>
          <Input id="mkt-roi-to" type="date" dir="ltr" value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} />
        </FormField>
        <FilterSelect label={t("campaigns.fields.channel")} value={channel} onChange={setChannel} options={channelOptions} allLabel={t("common.allChannels")} />
      </div>
      <InfoBanner tone="neutral" title={t("attributions.cogsNote")} />

      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("roi.empty")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("roi.campaign")}</TableHead>
                <TableHead>{t("campaigns.fields.channel")}</TableHead>
                <TableHead className="text-end">{t("performance.sent")}</TableHead>
                <TableHead className="text-end">{t("performance.revenue")}</TableHead>
                <TableHead className="text-end">{t("performance.cost")}</TableHead>
                <TableHead className="text-end">{t("performance.margin")}</TableHead>
                <TableHead className="text-end">{t("performance.roi")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={row.campaign_id ?? index}>
                  <TableCell>
                    {row.campaign_id ? (
                      <Link to={`/marketing/campaigns/${row.campaign_id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                        <bdi>{row.name ?? row.campaign_name ?? "—"}</bdi>
                      </Link>
                    ) : (
                      <bdi>{row.name ?? row.campaign_name ?? "—"}</bdi>
                    )}
                  </TableCell>
                  <TableCell>{row.channel ? t(`channels.${row.channel}`) : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums">{typeof row.sent === "number" ? row.sent.toLocaleString(language) : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.revenue)}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.cost)}</TableCell>
                  <TableCell className="text-end tabular-nums">{row.margin ? format(row.margin) : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums">{roiText(row.roi)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}

      {totals && (
        <dl className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-4">
          <div><dt className="type-caption text-fg-secondary">{t("performance.revenue")}</dt><dd className="tabular-nums type-body text-fg">{format(textAt(totals, ["revenue"]) ?? numberAt(totals, ["revenue"]))}</dd></div>
          <div><dt className="type-caption text-fg-secondary">{t("performance.cost")}</dt><dd className="tabular-nums type-body text-fg">{format(textAt(totals, ["cost"]) ?? numberAt(totals, ["cost"]))}</dd></div>
          <div><dt className="type-caption text-fg-secondary">{t("performance.margin")}</dt><dd className="tabular-nums type-body text-fg">{textAt(totals, ["margin"]) ? format(textAt(totals, ["margin"])) : "—"}</dd></div>
          <div><dt className="type-caption text-fg-secondary">{t("performance.roi")}</dt><dd className="tabular-nums type-body text-fg">{roiText(totals.roi)}</dd></div>
        </dl>
      )}
    </section>
  );
}
