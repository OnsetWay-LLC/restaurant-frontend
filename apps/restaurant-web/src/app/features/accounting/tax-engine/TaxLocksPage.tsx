import {
  useState,
} from "react";

import {
  Lock,
  LockOpen,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  PageHeader,
  Select,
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
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  lockActive,
  pickLabel,
} from "./tax-engine-logic";

import {
  TAXE,
  useLocks,
  useReleaseLock,
  useSaveTaxSetupSettings,
  useTaxSetupSettings,
  useTemplates,
} from "./tax-engine.api";

import {
  Empty,
  Panel,
  ReasonSheet,
} from "./tax-engine-ui";

import {
  lang,
  useTx,
} from "./tax-engine-hooks";

/*
 * ==========================================
 * TAX PERIOD LOCKS — /accounting/tax-locks
 * ==========================================
 *
 * T2 §8: approving a return locks its days
 * (no second return, customs declaration,
 * adjustment or review decision inside them).
 * Released when an amendment is approved or
 * explicitly here (acc.tax-lock.release).
 * Journal posting is NOT blocked by it yet.
 * The whole feature can be turned off.
 */
export function TaxLocksPage() {
  const t = useTx();
  const list = useListUrlState(["state"]);
  const state = list.filters.state ?? "active";
  const { book, bookId, openBooks, setBook } = useBookParam();
  const locks = useLocks({ book_branch_id: bookId ?? undefined, state });
  const templates = useTemplates({});
  const settings = useTaxSetupSettings();
  const saveSettings = useSaveTaxSetupSettings();
  const canRelease = useCan(TAXE.lockRelease);
  const canSetup = useCan(TAXE.setupManage);
  const release = useReleaseLock();
  const showError = useAccountingErrorToast();
  const [releasing, setReleasing] = useState<string | null>(null);
  const language = lang();
  const templateName = (code: string) => {
    const row = (templates.data ?? []).find((item) => item.code === code && item.status === "active") ?? (templates.data ?? []).find((item) => item.code === code);

    return row ? pickLabel(row.name_ar, row.name_en, language, code) : code;
  };

  return (
    <section className="space-y-5">
      <PageHeader title={t("taxEngine.locks.title")} description={t("taxEngine.locks.description")} />

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3">
        <div>
          <p className="type-body-sm font-semibold text-fg">{t("taxEngine.locks.enforce")}</p>
          <p className="type-caption text-fg-secondary">{t("taxEngine.locks.enforceHint")}</p>
        </div>
        {settings.isPending ? (
          <Skeleton className="h-6 w-12" />
        ) : (
          <Switch
            aria-label={t("taxEngine.locks.enforce")}
            checked={settings.data?.enforce_period_lock !== false}
            disabled={!canSetup || saveSettings.isPending}
            onCheckedChange={(checked: boolean) => {
              saveSettings.mutate({ enforce_period_lock: checked }, { onSuccess: () => toast.success(t("taxEngine.saved")), onError: showError });
            }}
          />
        )}
      </div>

      <InfoBanner tone="neutral" icon={<Lock />} title={t("taxEngine.locks.postingNoteTitle")} description={t("taxEngine.locks.postingNote")} />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <BookPicker id="locks-book" books={openBooks} value={book} onChange={setBook} />
        <FormField id="locks-state" label={t("taxEngine.status")} className="gap-1 sm:w-48">
          <Select aria-label={t("taxEngine.status")} dir={i18n.dir()} value={state} onValueChange={(value) => list.setFilter("state", value === "active" ? null : value)} options={(["active", "released", "all"] as const).map((value) => ({ value, label: t(`taxEngine.locks.states.${value}`) }))} />
        </FormField>
      </div>

      {locks.isPending ? (
        <Skeleton className="h-60 rounded-card" />
      ) : locks.error ? (
        <AccountingLoadError error={locks.error} onRetry={() => void locks.refetch()} />
      ) : (
        <Panel title={t("taxEngine.locks.list")} action={!locks.data?.enforced && <Badge variant="warning">{t("taxEngine.locks.notEnforced")}</Badge>}>
          {(locks.data?.items ?? []).length === 0 ? (
            <Empty>{t("taxEngine.locks.none")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxEngine.locks.period")}</TableHead>
                  <TableHead>{t("taxEngine.assignments.template")}</TableHead>
                  <TableHead>{t("taxEngine.locks.lockedAt")}</TableHead>
                  <TableHead>{t("taxEngine.status")}</TableHead>
                  <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(locks.data?.items ?? []).map((row) => {
                  const active = lockActive(row);

                  return (
                    <TableRow key={row.id}>
                      <TableCell>{formatDay(row.period_from, language)} – {formatDay(row.period_to, language)}</TableCell>
                      <TableCell>{templateName(row.template_code)}</TableCell>
                      <TableCell>{formatDay(row.locked_at.slice(0, 10), language)}</TableCell>
                      <TableCell>
                        <Badge variant={active ? "warning" : "neutral"}>{active ? t("taxEngine.locks.states.active") : t("taxEngine.locks.states.released")}</Badge>
                        {row.release_reason && <p className="type-caption text-fg-muted">{row.release_reason}</p>}
                      </TableCell>
                      <TableCell className="text-end">
                        {active && canRelease && (
                          <Button size="sm" variant="outline" onClick={() => setReleasing(row.id)}>
                            <LockOpen aria-hidden="true" className="size-4" />
                            {t("taxEngine.locks.release")}
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {releasing && (
        <ReasonSheet
          title={t("taxEngine.locks.releaseTitle")}
          description={t("taxEngine.locks.releaseDescription")}
          submitLabel={t("taxEngine.locks.release")}
          destructive
          onClose={() => setReleasing(null)}
          onSubmit={async (reason) => {
            await release.mutateAsync({ id: releasing, reason });
            toast.success(t("taxEngine.locks.released"));
          }}
        />
      )}
    </section>
  );
}
