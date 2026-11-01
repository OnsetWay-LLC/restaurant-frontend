import {
  useState,
  type ReactNode,
} from "react";

import {
  CheckCircle2,
  CircleAlert,
  History,
  Info,
  Lock,
  LockOpen,
  ShieldAlert,
  XCircle,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
} from "../accounting.queries";

import {
  Amount,
} from "../components/accounting-ui";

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
  closeActions,
  liveClose,
  needsReason,
  useCloseAction,
  useCloseChecklist,
  useOpeningBalances,
  useRequestClose,
  useYearClose,
  useYearCloses,
  type CloseAction,
  type FiscalYearClose,
} from "./year-close.api";

const STATUS_VARIANT = {
  requested: "warning",
  closed: "success",
  rejected: "danger",
  cancelled: "neutral",
  reopen_requested: "warning",
  reopened: "info",
} as const;

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

/*
 * ==========================================
 * YEAR CLOSE — /accounting/year-close
 * ==========================================
 *
 * §15.2, one book and one year at a time:
 *
 *  Book [Head office ▾]   Year [2025 ▾]
 *  1 Checklist  ✓ year ended  ✗ 2 entries waiting  ⚠ periods open  ℹ accruals
 *  2 [Request close] (blocked while a blocking item fails)
 *  3 Requests: requested → Approve / Reject / Cancel
 *              closed    → Request reopening → Approve / Reject
 *     + history of each round
 *  4 Opening balances of the next year (read only)
 *
 * A closed year is frozen for every entry
 * (FISCAL_YEAR_CLOSED); reopen from the
 * latest year back.
 */
export function YearClosePage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    profile,
  } =
    useAccessProfile();

  const canUpdate =
    useCan(ACC.periodUpdate);

  const canApprove =
    useCan(ACC.periodApprove);

  const settings =
    useAccountingSettings();

  const {
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const current =
    settings.data?.currentFiscalYear ?? new Date().getFullYear();

  const [
    year,
    setYear,
  ] =
    useState<number | null>(null);

  const shownYear =
    year ?? current - 1;

  const checklist =
    useCloseChecklist(shownYear, bookId);

  const closes =
    useYearCloses(shownYear, bookId);

  const live =
    liveClose(closes.data ?? []);

  const opening =
    useOpeningBalances(shownYear, bookId, true);

  const request =
    useRequestClose();

  const showError =
    useAccountingErrorToast();

  const [
    requesting,
    setRequesting,
  ] =
    useState(false);

  const [
    note,
    setNote,
  ] =
    useState("");

  const [
    detailId,
    setDetailId,
  ] =
    useState<string | null>(null);

  const years =
    [current, current - 1, current - 2, current - 3];

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("yearClose.title")}
        description={t("yearClose.description")}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <BookPicker
          id="year-close-book"
          books={openBooks}
          value={book}
          onChange={setBook}
        />
        <FormField
          id="year-close-year"
          label={t("yearClose.year")}
          className="gap-1 sm:w-40"
        >
          <Select
            aria-label={t("yearClose.year")}
            dir={i18n.dir()}
            value={String(shownYear)}
            onValueChange={(value) => setYear(Number(value))}
            options={years.map((value) => ({ value: String(value), label: String(value) }))}
          />
        </FormField>
      </div>

      {/* 1 Checklist */}
      <section className="space-y-3 rounded-card border border-border bg-surface p-4">
        <h2 className="type-body font-semibold text-fg">{t("yearClose.checklist.title", { year: shownYear })}</h2>
        {checklist.isPending ? (
          <Skeleton className="h-32 rounded-card" />
        ) : checklist.isError || !checklist.data ? (
          <AccountingLoadError
  error={checklist.error}
  onRetry={() => {
              void checklist.refetch();
            }}
/>
        ) : (
          <>
            <ul className="space-y-2">
              {checklist.data.items.map((item) => (
                <li
                  key={item.code}
                  className="flex items-start gap-3 rounded-input border border-border px-3 py-2.5"
                >
                  {item.passed ? (
                    <CheckCircle2
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-success"
                    />
                  ) : item.severity === "blocking" ? (
                    <XCircle
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-danger"
                    />
                  ) : item.severity === "warning" ? (
                    <CircleAlert
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-warning"
                    />
                  ) : (
                    <Info
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-info"
                    />
                  )}
                  <div className="min-w-0">
                    <p className="type-body-sm font-medium text-fg">{t(`yearClose.checks.${item.code}`, { defaultValue: item.message })}</p>
                    <p className="type-caption text-fg-secondary">
                      {t(`yearClose.severity.${item.severity}`)} · {item.passed ? t("yearClose.passed") : t("yearClose.failed")}
                      {item.code === "PENDING_ENTRIES" && !item.passed && (
                        <>
                          {" · "}
                          <Link
                            to={`/accounting/journal-entries?status=pending_approval${book && !book.isMother ? `&book=${book.branchId}` : ""}`}
                            className="text-brand-primary underline-offset-4 hover:underline"
                          >
                            {t("yearClose.openEntries")}
                          </Link>
                        </>
                      )}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
            {canUpdate && !live && (
              <div className="flex flex-wrap items-center gap-3">
                <Button
                  disabled={!checklist.data.can_close}
                  onClick={() => setRequesting(true)}
                >
                  <Lock
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("yearClose.request")}
                </Button>
                {!checklist.data.can_close && <span className="type-caption text-fg-secondary">{t("yearClose.cantClose")}</span>}
              </div>
            )}
          </>
        )}
      </section>

      {/* 2 Requests */}
      <section className="space-y-3">
        <h2 className="type-body font-semibold text-fg">{t("yearClose.requests")}</h2>
        {closes.isPending ? (
          <Skeleton className="h-24 rounded-card" />
        ) : (closes.data ?? []).length === 0 ? (
          <p className="rounded-card border border-dashed border-border bg-surface px-4 py-6 text-center type-body-sm text-fg-secondary">{t("yearClose.noRequests")}</p>
        ) : (
          <ul className="space-y-3">
            {(closes.data ?? []).map((close) => (
              <CloseCard
                key={close.id}
                close={close}
                me={profile?.user.id ?? null}
                can={{ canUpdate, canApprove, allowSelfApproval: settings.data?.allowSelfApproval ?? false }}
                onHistory={() => setDetailId(close.id)}
              />
            ))}
          </ul>
        )}
      </section>

      {/* 3 Opening balances */}
      <section className="space-y-3">
        <h2 className="type-body font-semibold text-fg">{t("yearClose.opening.title", { year: shownYear + 1 })}</h2>
        {opening.isPending ? (
          <Skeleton className="h-24 rounded-card" />
        ) : opening.isError || !opening.data ? (
          <p className="type-caption text-fg-secondary">{t("yearClose.opening.none")}</p>
        ) : (
          <>
            {!opening.data.year_closed && (
              <InfoBanner
                tone="info"
                icon={<Info />}
                title={t("yearClose.opening.notClosed")}
              />
            )}
            <p className="type-caption text-fg-secondary">{t("yearClose.opening.hint", { date: formatDay(opening.data.as_of, locale) })}</p>
            <div className="overflow-x-auto rounded-card border border-border bg-surface">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("yearClose.opening.account")}</TableHead>
                    <TableHead className="text-end">{t("parties.debit")}</TableHead>
                    <TableHead className="text-end">{t("parties.credit")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {opening.data.lines.map((line) => (
                    <TableRow key={line.account_id}>
                      <TableCell>
                        <bdi
                          dir="ltr"
                          className="me-2 font-mono text-fg-secondary"
                        >
                          {line.code}
                        </bdi>
                        {line.name}
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={line.debit_amount} />
                      </TableCell>
                      <TableCell className="text-end">
                        <Amount value={line.credit_amount} />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
                <TableFooter>
                  <TableRow>
                    <TableCell className="font-semibold">{t("statements.total")}</TableCell>
                    <TableCell className="text-end">
                      <Amount
                        value={opening.data.total_debit}
                        strong
                      />
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount
                        value={opening.data.total_credit}
                        strong
                      />
                    </TableCell>
                  </TableRow>
                </TableFooter>
              </Table>
            </div>
          </>
        )}
      </section>

      {requesting && bookId && (
        <ConfirmDialog
          open
          onOpenChange={setRequesting}
          title={t("yearClose.requestTitle", { year: shownYear, name: book?.branchName ?? "" })}
          description={t("yearClose.requestDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("yearClose.request")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          onConfirm={async () => {
            await request.mutateAsync({ year: shownYear, bookId, note: note.trim() || undefined });
            toast.success(t("yearClose.requested", { year: shownYear }));
            setNote("");
          }}
          onConfirmError={showError}
        >
          <FormField
            id="year-close-note"
            label={t("yearClose.note")}
          >
            <Textarea
              id="year-close-note"
              rows={2}
              maxLength={500}
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </FormField>
        </ConfirmDialog>
      )}

      {detailId && (
        <HistoryDialog
          id={detailId}
          onOpenChange={(open) => !open && setDetailId(null)}
        />
      )}
    </section>
  );
}

function CloseCard({
  close,
  me,
  can,
  onHistory,
}: {
  close: FiscalYearClose;
  me: string | null;
  can: { canUpdate: boolean; canApprove: boolean; allowSelfApproval: boolean };
  onHistory: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const run =
    useCloseAction();

  const showError =
    useAccountingErrorToast();

  const [
    action,
    setAction,
  ] =
    useState<CloseAction | null>(null);

  const [
    reason,
    setReason,
  ] =
    useState("");

  const actions =
    closeActions(close, { me, ...can });

  const locale =
    i18n.resolvedLanguage ?? "en";

  const trimmed =
    reason.trim();

  const button =
    (value: CloseAction, label: string, variant: "primary" | "outline" | "destructive-outline", icon?: ReactNode, disabled = false) => (
      <Button
        size="sm"
        variant={variant}
        disabled={disabled}
        onClick={() => {
          setReason("");
          setAction(value);
        }}
      >
        {icon}
        {label}
      </Button>
    );

  return (
    <li className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="type-body-sm font-semibold text-fg">{t("yearClose.round", { n: close.generation })}</span>
        <Badge variant={STATUS_VARIANT[close.status]}>{t(`yearClose.status.${close.status}`)}</Badge>
        {close.net_result !== null && (
          <span className="type-caption text-fg-secondary">
            {t("yearClose.netResult")}: <Amount value={close.net_result} strong />
          </span>
        )}
      </div>
      <p className="type-caption text-fg-secondary">
        {close.requested_at && t("yearClose.requestedAt", { date: formatDay(close.requested_at.slice(0, 10), locale) })}
        {close.request_note && ` · ${close.request_note}`}
      </p>
      {close.reject_reason && close.status === "rejected" && (
        <InfoBanner
          tone="warning"
          icon={<XCircle />}
          title={t("yearClose.rejectedWith")}
          description={close.reject_reason}
        />
      )}
      {close.reopen_reason && (
        <p className="type-caption text-fg-secondary">
          {t("yearClose.reopenReason")}: {close.reopen_reason}
        </p>
      )}
      {(actions.approveBlocked || actions.approveReopenBlocked) && (
        <InfoBanner
          tone="neutral"
          icon={<ShieldAlert />}
          title={t("yearClose.selfApprovalTitle")}
          description={t("yearClose.selfApproval")}
        />
      )}
      <div className="flex flex-wrap gap-2">
        {actions.approve && button("approve", t("yearClose.actions.approve"), "primary", <Lock aria-hidden="true" className="size-4" />, actions.approveBlocked)}
        {actions.reject && button("reject", t("yearClose.actions.reject"), "destructive-outline")}
        {actions.cancel && button("cancel", t("yearClose.actions.cancel"), "outline")}
        {actions.requestReopen && button("request-reopen", t("yearClose.actions.requestReopen"), "outline", <LockOpen aria-hidden="true" className="size-4" />)}
        {actions.approveReopen && button("approve-reopen", t("yearClose.actions.approveReopen"), "primary", undefined, actions.approveReopenBlocked)}
        {actions.rejectReopen && button("reject-reopen", t("yearClose.actions.rejectReopen"), "destructive-outline")}
        <Button
          size="sm"
          variant="ghost"
          onClick={onHistory}
        >
          <History
            aria-hidden="true"
            className="size-4"
          />
          {t("yearClose.history")}
        </Button>
        {close.closing_entry_id && (
          <Link
            to={`/accounting/journal-entries/${close.closing_entry_id}`}
            className="inline-flex items-center px-2 type-body-sm text-brand-primary underline-offset-4 hover:underline"
          >
            {t("yearClose.closingEntry")}
          </Link>
        )}
      </div>

      {action && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setAction(null)}
          title={t(`yearClose.confirm.${action}.title`, { year: close.fiscal_year })}
          description={t(`yearClose.confirm.${action}.description`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`yearClose.confirm.${action}.action`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={action.startsWith("reject") || action === "cancel" ? "destructive" : "primary"}
          confirmDisabled={needsReason(action) && (trimmed.length === 0 || trimmed.length > 500)}
          onConfirm={async () => {
            await run.mutateAsync({ id: close.id, action, reason: trimmed });
            toast.success(t(`yearClose.confirm.${action}.done`, { year: close.fiscal_year }));
          }}
          onConfirmError={showError}
        >
          {needsReason(action) && (
            <FormField
              id="year-close-reason"
              label={t("yearClose.reason")}
              required
            >
              <Textarea
                id="year-close-reason"
                rows={3}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </FormField>
          )}
        </ConfirmDialog>
      )}
    </li>
  );
}

function HistoryDialog({
  id,
  onOpenChange,
}: {
  id: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const detail =
    useYearClose(id);

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("yearClose.history")}
      description={t("yearClose.historyHint")}
      cancelLabel={t("common.close")}
      confirmLabel={t("common.close")}
      confirmVariant="primary"
      onConfirm={() => undefined}
    >
      {detail.isPending ? (
        <Skeleton className="h-24" />
      ) : (
        <ol className="space-y-2">
          {(detail.data?.events ?? []).map((event) => (
            <li
              key={event.id}
              className="rounded-input border border-border px-3 py-2"
            >
              <p className="type-body-sm font-medium text-fg">{t(`yearClose.events.${event.event_type}`, { defaultValue: event.event_type })}</p>
              <p className="type-caption text-fg-secondary">
                {new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(event.occurred_at))}
                {event.actor_name && ` · ${event.actor_name}`}
                {event.note && ` · ${event.note}`}
              </p>
            </li>
          ))}
        </ol>
      )}
    </ConfirmDialog>
  );
}
