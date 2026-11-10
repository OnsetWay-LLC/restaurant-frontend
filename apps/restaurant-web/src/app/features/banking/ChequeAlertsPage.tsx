import {
  useState,
} from "react";

import {
  BellRing,
  Play,
} from "lucide-react";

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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  CHQ,
  useChequeAlerts,
  useRunChequeAlerts,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  alertEmailState,
  pageCount,
  type AlertEmailState,
  type Tone,
} from "./banking.logic";

import {
  ToneBadge,
} from "./banking-ui";

const LIMIT = 50;

const EMAIL_TONE: Record<AlertEmailState, Tone> = {
  none: "neutral",
  queued: "success",
  not_configured: "warning",
  no_recipients: "warning",
  failed: "danger",
};

/*
 * ==========================================
 * CHEQUE ALERTS — /banking/cheque-alerts (Z2 §3)
 * ==========================================
 *
 * The alert log with the real e-mail outcome
 * (queued / not set up / no recipients /
 * failed) — never claims a send that didn't
 * happen. "Run now" runs the daily check.
 */
export function ChequeAlertsPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useBankingErrorToast();
  const canRun = useCan(CHQ.clear);
  const [page, setPage] = useState(1);
  const query = useChequeAlerts({ page, limit: LIMIT });
  const run = useRunChequeAlerts();
  const rows = query.data?.items ?? [];

  return (
    <ListPageTemplate
      title={t("alerts.title")}
      description={t("alerts.description")}
      total={query.data?.total}
      primaryAction={
        canRun ? (
          <Button
            disabled={run.isPending}
            onClick={async () => {
              try {
                const result = await run.mutateAsync(undefined);

                toast.success(t("alerts.ran", { count: Number(result?.processed ?? result?.created ?? 0) }), {
                  description: t("alerts.ranEmail", {
                    queued: Number(result?.email_queued ?? 0),
                    notConfigured: Number(result?.email_not_configured ?? 0),
                    noRecipients: Number(result?.email_no_recipients ?? 0),
                    failed: Number(result?.failed ?? 0),
                  }),
                });
              } catch (error) {
                showError(error);
              }
            }}
          >
            <Play aria-hidden="true" className="size-4" />
            {t("alerts.run")}
          </Button>
        ) : undefined
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isEmpty={rows.length === 0}
      empty={{ icon: <BellRing aria-hidden="true" className="size-6" />, title: t("alerts.empty") }}
      pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("cheques.number")}</TableHead>
              <TableHead>{t("alerts.when")}</TableHead>
              <TableHead>{t("alerts.channels")}</TableHead>
              <TableHead>{t("alerts.email")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => {
              const state = alertEmailState(row);
              const channels = (row.channels ?? "").split(",").map((value) => value.trim()).filter(Boolean);

              return (
                <TableRow key={row.id}>
                  <TableCell className="tabular-nums">{row.cheque_no != null ? <bdi dir="ltr">{String(row.cheque_no)}</bdi> : "—"}</TableCell>
                  <TableCell>{row.created_at ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                  <TableCell>{channels.length ? channels.map((value) => t(`alerts.channel.${value === "email" ? "email" : "in_app"}`)).join(" · ") : "—"}</TableCell>
                  <TableCell>
                    <ToneBadge tone={EMAIL_TONE[state]}>{t(`alerts.emailStatus.${state}`)}</ToneBadge>
                    {row.email_delivery ? (
                      <p className="mt-1 type-caption text-fg-secondary">{t("alerts.delivery", { sent: Number(row.email_delivery.sent ?? 0), failed: Number(row.email_delivery.failed ?? 0) })}</p>
                    ) : null}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
