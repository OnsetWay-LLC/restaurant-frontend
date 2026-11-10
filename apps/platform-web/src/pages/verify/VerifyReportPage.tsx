import {
  useQuery,
} from "@tanstack/react-query";

import {
  BadgeCheck,
  FileQuestion,
  FileWarning,
  FileX2,
  LoaderCircle,
  WifiOff,
} from "lucide-react";

import {
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  StatusIcon,
} from "@onsetway/ui";

import {
  cleanCode,
  cleanHash,
  periodOf,
  titleOf,
  verdictOf,
  verdictTone,
  type Verdict,
  type VerifyResult,
} from "./verify-report";

/*
 * ==========================================
 * /reports/verify/:code?h=… — PUBLIC
 * ==========================================
 *
 * Opened from the QR / link printed on a
 * certified report (W5 §4.3). Works without
 * signing in: says whether the report is
 * genuine, revoked, or the file was changed.
 */
const ICONS: Record<Verdict, typeof BadgeCheck> = {
  authentic: BadgeCheck,
  unchecked: BadgeCheck,
  mismatch: FileWarning,
  revoked: FileX2,
  notFound: FileQuestion,
};

function Row({ label, value }: { label: string; value: string | null | undefined }) {
  if (!value) return null;

  return (
    <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 py-2">
      <dt className="type-body-sm text-fg-secondary">{label}</dt>
      <dd className="type-body-sm font-medium text-fg"><bdi>{value}</bdi></dd>
    </div>
  );
}

export function VerifyReportPage() {
  const { t } = useTranslation("platform/verify");
  const params = useParams();
  const [search] = useSearchParams();
  const code = cleanCode(params.code);
  const hash = cleanHash(search.get("h"));
  const locale = i18n.resolvedLanguage ?? "en";
  const query = useQuery({
    queryKey: ["verify-report", code, hash],
    queryFn: async () => {
      try {
        const { data } = await getApiClient().get<VerifyResult>(`/reports/verify/${encodeURIComponent(code ?? "")}`, { params: hash ? { h: hash } : {} });

        return data;
      } catch (error) {
        if (toApiError(error).status === 404) return null;

        throw error;
      }
    },
    enabled: Boolean(code),
    retry: false,
    staleTime: Infinity,
  });

  const errorKind = query.isError ? (toApiError(query.error).status === 429 ? "rateLimited" : toApiError(query.error).kind === "network" ? "network" : "failed") : null;
  const verdict = code ? (query.isSuccess ? verdictOf(query.data) : null) : "notFound";
  const result = query.data ?? null;
  const period = periodOf(result?.params ?? null);
  const Icon = verdict ? ICONS[verdict] : LoaderCircle;

  return (
    <main className="flex min-h-dvh flex-col items-center bg-app-bg px-4 py-10 sm:py-16">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <OnsetwayBrand size="3.5rem" animated={false} />
          <p className="type-label font-semibold uppercase tracking-[0.18em] text-brand-primary">{t("eyebrow")}</p>
        </div>

        <section className="space-y-5 rounded-card border border-border bg-surface p-6 shadow-sm">
          {query.isPending && code ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <StatusIcon tone="loading" icon={<LoaderCircle />} />
              <p className="type-body text-fg-secondary">{t("checking")}</p>
            </div>
          ) : errorKind ? (
            <div className="flex flex-col items-center gap-3 py-6 text-center">
              <StatusIcon tone="danger" icon={<WifiOff />} />
              <h1 className="type-section-title font-semibold text-fg">{t(`errors.${errorKind}.title`)}</h1>
              <p className="type-body-sm text-fg-secondary">{t(`errors.${errorKind}.description`)}</p>
              <Button variant="outline" onClick={() => void query.refetch()}>{t("tryAgain")}</Button>
            </div>
          ) : verdict ? (
            <>
              <div className="flex flex-col items-center gap-3 text-center">
                <StatusIcon tone={verdictTone(verdict)} icon={<Icon />} />
                <h1 className="type-section-title font-semibold text-fg">{t(`verdict.${verdict}.title`)}</h1>
                <p className="type-body-sm text-fg-secondary">{t(`verdict.${verdict}.description`)}</p>
              </div>
              {result && (
                <dl className="divide-y divide-table-divider border-t border-border">
                  <Row label={t("fields.organization")} value={result.org_name} />
                  <Row label={t("fields.report")} value={titleOf(result, locale) ?? (result.report_key ? t(`reports.${result.report_key.replace(/-/g, "_")}`, { defaultValue: result.report_key }) : null)} />
                  <Row label={t("fields.serial")} value={result.serial_no} />
                  <Row label={t("fields.issuedAt")} value={result.issued_at ? formatDateTime(result.issued_at, locale) : null} />
                  <Row label={t("fields.asOf")} value={period.asOf ? formatDay(period.asOf, locale) : null} />
                  <Row label={t("fields.period")} value={period.from && period.to ? t("fields.periodValue", { from: formatDay(period.from, locale), to: formatDay(period.to, locale) }) : null} />
                  <Row label={t("fields.rows")} value={typeof result.row_count === "number" ? new Intl.NumberFormat(locale).format(result.row_count) : null} />
                  <Row label={t("fields.format")} value={result.format ? result.format.toUpperCase() : null} />
                  <Row label={t("fields.revokedAt")} value={result.revoked_at ? formatDateTime(result.revoked_at, locale) : null} />
                </dl>
              )}
              {result && !hash && result.status !== "revoked" && <p className="type-caption text-fg-muted">{t("noHash")}</p>}
            </>
          ) : null}
        </section>

        <p className="text-center type-caption text-fg-muted">{t("privacy")}</p>
      </div>
    </main>
  );
}
