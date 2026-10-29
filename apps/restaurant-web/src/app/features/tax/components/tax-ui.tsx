import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  StatusBadge,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  formatRate,
} from "../tax-logic";

import type {
  ExemptionStatus,
  OverrideStatus,
  RateSource,
  RateState,
  TaxTreatment,
} from "../tax.types";

/*
 * standard = blue · zero rated = green ·
 * exempt = grey.
 */
export function TreatmentBadge({
  treatment,
}: {
  treatment: TaxTreatment;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  return <Badge variant={treatment === "standard" ? "info" : treatment === "zero_rated" ? "success" : "neutral"}>{t(`treatment.${treatment}.label`)}</Badge>;
}

const RATE_STATE: Record<RateState, StatusBadgeStatus> = {
  current: "active",
  scheduled: "info",
  past: "inactive",
  cancelled: "locked",
};

export function RateStateBadge({
  state,
}: {
  state: RateState;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  return <StatusBadge status={RATE_STATE[state]}>{t(`rates.state.${state}`)}</StatusBadge>;
}

const OVERRIDE_STATUS: Record<OverrideStatus, StatusBadgeStatus> = {
  active: "active",
  scheduled: "info",
  ended: "inactive",
  cancelled: "locked",
};

export function OverrideStatusBadge({
  status,
}: {
  status: OverrideStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  return <StatusBadge status={OVERRIDE_STATUS[status]}>{t(`overrides.status.${status}`)}</StatusBadge>;
}

const EXEMPTION_STATUS: Record<ExemptionStatus, StatusBadgeStatus> = {
  pending_approval: "pending",
  approved: "success",
  used: "inactive",
  rejected: "error",
  cancelled: "locked",
};

export function ExemptionStatusBadge({
  status,
}: {
  status: ExemptionStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  return <StatusBadge status={EXEMPTION_STATUS[status]}>{t(`exemptions.status.${status}`)}</StatusBadge>;
}

/*
 * Where a branch's rate comes from.
 */
export function RateSourceBadge({
  source,
}: {
  source: RateSource;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const variant =
    source === "branch" ? "warning" : source === "missing" ? "danger" : "neutral";

  return <Badge variant={variant}>{t(`branchRates.source.${source}`)}</Badge>;
}

/*
 * "16%" in the reader's digits, always LTR.
 */
export function Rate({
  value,
  className,
}: {
  value: number | null;
  className?: string;
}) {
  const {
    i18n,
  } =
    useTranslation();

  return (
    <bdi
      dir="ltr"
      className={className}
    >
      {formatRate(value, i18n.resolvedLanguage ?? "en")}
    </bdi>
  );
}

/*
 * +2% red (more tax than the head office),
 * −8% green (less).
 */
export function RateDifference({
  value,
}: {
  value: number | null;
}) {
  const {
    i18n,
  } =
    useTranslation();

  if (value === null) {
    return <span className="text-fg-muted">—</span>;
  }

  const tone =
    value === 0 ? "text-fg-muted" : value < 0 ? "text-success" : "text-danger";

  return (
    <bdi
      dir="ltr"
      className={`font-semibold ${tone}`}
    >
      {new Intl.NumberFormat(i18n.resolvedLanguage ?? "en", { maximumFractionDigits: 4, signDisplay: "exceptZero" }).format(value)}%
    </bdi>
  );
}
