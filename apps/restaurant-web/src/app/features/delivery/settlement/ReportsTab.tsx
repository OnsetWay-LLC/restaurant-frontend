import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  SegmentedControl,
} from "@onsetway/ui";

import {
  useDlvRead,
} from "./settlement.api";

import {
  reportOf,
} from "./settlement-logic";

import {
  GenericTable,
  Loaded,
  ProviderSelect,
  Totals,
} from "./settlement-ui";

/*
 * ==========================================
 * DELIVERY REPORTS (D1 §7)
 * ==========================================
 *
 * Platform receivables aging (as of a day),
 * delivery SLA, and each platform's
 * performance. The reply's columns aren't
 * fixed: the table shows what comes back.
 */
const REPORTS = ["aging", "sla", "platform-performance"] as const;
type Report = (typeof REPORTS)[number];

const today = () => new Date().toISOString().slice(0, 10);

export function ReportsTab() {
  const { t } = useTranslation("restaurant/delivery");
  const [report, setReport] = useState<Report>("aging");
  const [asOf, setAsOf] = useState(today());
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [providerId, setProviderId] = useState("");
  const params = report === "aging" ? { as_of: asOf, provider_id: providerId } : { from, to, provider_id: providerId };
  const query = useDlvRead(`reports/${report}`, params);
  const data = reportOf(query.data);

  return (
    <div className="space-y-4">
      <SegmentedControl
        aria-label={t("settlement.reports.pick")}
        dir={i18n.dir()}
        value={report}
        onValueChange={(value) => setReport(value as Report)}
        options={REPORTS.map((value) => ({ value, label: t(`settlement.reports.${value}`) }))}
      />
      <p className="type-body-sm text-fg-secondary">{t(`settlement.reports.${report}Hint`)}</p>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <ProviderSelect id="rpt-provider" value={providerId} allowAll onChange={setProviderId} />
        {report === "aging" ? (
          <FormField id="rpt-asof" label={t("settlement.reports.asOf")} className="gap-1 sm:w-48">
            <Input id="rpt-asof" type="date" dir="ltr" value={asOf} onChange={(event) => setAsOf(event.target.value || today())} />
          </FormField>
        ) : (
          <>
            <FormField id="rpt-from" label={t("settlement.fields.from")} className="gap-1 sm:w-48">
              <Input id="rpt-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
            </FormField>
            <FormField id="rpt-to" label={t("settlement.fields.to")} className="gap-1 sm:w-48">
              <Input id="rpt-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
            </FormField>
          </>
        )}
      </div>
      <Loaded query={query} isEmpty={!data.rows.length && !data.totals.length} empty={{ title: t("settlement.reports.empty") }}>
        <div className="space-y-4">
          <Totals pairs={data.totals} />
          <GenericTable rows={data.rows} emptyLabel={t("settlement.noRows")} />
        </div>
      </Loaded>
    </div>
  );
}
