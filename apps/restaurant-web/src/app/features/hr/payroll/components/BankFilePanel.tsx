import {
  useState,
} from "react";

import {
  Download,
  FileSpreadsheet,
  Landmark,
  UserX,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  InfoBanner,
  SectionCard,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  downloadBankFile,
  formatPay,
  usePayLocale,
  useBankSummary,
  type PayrollRun,
} from "@onsetway/self-service";

import {
  useHrErrorToast,
} from "../../use-hr-error-toast";

/*
 * Save a Blob under its name (the file needs
 * the token, so no direct link).
 */
function save(blob: Blob, filename: string) {
  const url =
    URL.createObjectURL(blob);

  const anchor =
    document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

/*
 * ==========================================
 * BANK FILE (approved runs)
 * ==========================================
 *
 * GET …/bank-file/summary first: how many
 * are in the file and for how much, and who
 * isn't (no IBAN — pay them another way; a
 * link to fix their bank details). Then
 * GET …/bank-file: the CSV to upload to the
 * bank (opens in Excel, Arabic intact).
 */
export function BankFilePanel({
  run,
}: {
  run: PayrollRun;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/payroll",
    );

  const locale =
    usePayLocale();

  const showError =
    useHrErrorToast();

  const query =
    useBankSummary(run.id);

  const [
    busy,
    setBusy,
  ] =
    useState(false);

  const summary =
    query.data;

  const money = (value: number) =>
    formatPay(value, locale, run.currency);

  if (query.isPending) return <Skeleton className="h-48 w-full" />;

  if (query.isError || !summary) {
    return (
      <ErrorState
        title={t("bank.error")}
        onRetry={() => {
          void query.refetch();
        }}
        retryLabel={t("bank.retry")}
      />
    );
  }

  return (
    <div className="space-y-5">
      <SectionCard
        title={t("bank.title")}
        icon={<Landmark />}
        actions={
          <Button
            isLoading={busy}
            disabled={summary.included === 0}
            onClick={async () => {
              setBusy(true);

              try {
                const file =
                  await downloadBankFile(run.id, summary.filename);

                save(file.blob, file.filename);
              } catch (error) {
                showError(error);
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download
              aria-hidden="true"
              className="size-4"
            />
            {t("bank.download")}
          </Button>
        }
      >
        <div className="space-y-4">
          <p className="type-body-sm text-fg-secondary">{t("bank.description")}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            <StatTile
              tone="success"
              icon={<FileSpreadsheet />}
              label={t("bank.included")}
              value={summary.included}
            />
            <StatTile
              tone="info"
              icon={<Landmark />}
              label={t("bank.total")}
              value={money(summary.total)}
            />
            <StatTile
              tone={summary.exceptions.length > 0 ? "warning" : "neutral"}
              icon={<UserX />}
              label={t("bank.exceptions")}
              value={summary.exceptions.length}
            />
          </div>
          <p className="type-caption text-fg-muted">
            {t("bank.filename")}{" "}
            <bdi
              dir="ltr"
              className="font-mono"
            >
              {summary.filename}
            </bdi>
          </p>
        </div>
      </SectionCard>

      {summary.exceptions.length > 0 && (
        <SectionCard
          title={t("bank.exceptionsTitle")}
          icon={<UserX />}
        >
          <InfoBanner
            tone="warning"
            title={t("bank.exceptionsHint")}
          />
          <ul className="mt-3 divide-y divide-table-divider rounded-card border border-border">
            {summary.exceptions.map((row) => (
              <li
                key={row.employeeId}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-fg">
                    <bdi>{row.name}</bdi>
                  </p>
                  <p className="type-caption text-fg-muted">
                    <bdi>{row.employeeCode}</bdi> · {money(row.net)}
                  </p>
                </div>
                <Link
                  to={`/hr/employees/${row.employeeId}?tab=pay`}
                  className="type-body-sm font-semibold text-brand-primary hover:underline"
                >
                  {t("bank.fixIban")}
                </Link>
              </li>
            ))}
          </ul>
        </SectionCard>
      )}
    </div>
  );
}
