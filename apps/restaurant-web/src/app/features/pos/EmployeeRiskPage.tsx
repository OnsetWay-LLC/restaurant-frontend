import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  FormField,
  InfoBanner,
  Meter,
  PageHeader,
  Skeleton,
} from "@onsetway/ui";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useRisk,
} from "./pos-common";

import {
  prettify,
  riskOf,
} from "./pos-logic";

import {
  BranchSelect,
  Fact,
  StaffPicker,
} from "./pos-ui";

const BAND_TONE = { low: "success", medium: "warning", high: "danger" } as const;

/*
 * ==========================================
 * EMPLOYEE RISK — /pos/risk (addendum §6)
 * ==========================================
 *
 * A 0–100 score from voids, discounts, refunds
 * and the like. It's a hint to look closer,
 * never proof of anything.
 */
export function EmployeeRiskPage() {
  const { t } = useTranslation("restaurant/pos");
  const [branchId, setBranchId] = usePageBranch();
  const [userId, setUserId] = useState("");
  const query = useRisk(userId, branchId);
  const risk = riskOf(query.data);

  return (
    <section className="space-y-5">
      <PageHeader title={t("risk.title")} description={t("risk.description")} />
      <InfoBanner tone="info" title={t("risk.advisory")} description={t("risk.advisoryHint")} />
      <div className="grid gap-3 sm:grid-cols-2 lg:max-w-2xl">
        <BranchSelect value={branchId} onChange={setBranchId} />
        <FormField id="risk-staff" label={t("common.staff")}>
          <StaffPicker id="risk-staff" value={userId} onChange={setUserId} />
        </FormField>
      </div>

      {!userId ? (
        <p className="type-body-sm text-fg-secondary">{t("risk.pick")}</p>
      ) : query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <Card title={t("risk.score")} aside={risk.band ? <Badge variant={BAND_TONE[risk.band]}>{t(`risk.bands.${risk.band}`)}</Badge> : undefined}>
          {risk.score === null ? (
            <p className="type-body-sm text-fg-secondary">{t("risk.noScore")}</p>
          ) : (
            <div className="space-y-2">
              <p className="text-3xl font-bold tabular-nums text-fg">{Math.round(risk.score)}<span className="type-body-sm font-normal text-fg-secondary"> / 100</span></p>
              <Meter value={risk.score} max={100} label={t("risk.score")} />
            </div>
          )}
          {risk.factors.length > 0 && (
            <dl className="grid gap-4 sm:grid-cols-3">
              {risk.factors.map((factor) => (
                <Fact key={factor.key} label={t(`risk.factors.${factor.key}`, { defaultValue: prettify(factor.key) })} value={<span className="tabular-nums">{factor.value}</span>} />
              ))}
            </dl>
          )}
        </Card>
      )}
    </section>
  );
}
