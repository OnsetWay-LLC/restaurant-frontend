import {
  useState,
} from "react";

import {
  CheckCircle2,
  FilePlus2,
  Landmark,
  Link2,
  Percent,
  Plus,
  ReceiptText,
  Trash2,
  TriangleAlert,
  Wallet,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  buttonVariants,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useDebouncedValue,
} from "../../../lib/use-debounced-value";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  ACC,
} from "../accounting-permissions";

import {
  Amount,
} from "../components/accounting-ui";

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
  ADJUSTMENT_KINDS,
  emptyForm,
  entryPreviewOf,
  figureRows,
  formFromView,
  formIssues,
  incomeTaxActions,
  lastYear,
  netDueKind,
  netDueOf,
  newAdjustment,
  percentText,
  rateIssue,
  returnPeriod,
  sameForm,
  sortReturns,
  STATUS_TONE,
  taxOf,
  toIncomeTaxBody,
  toSettingsBody,
  type AdjustmentKind,
  type AdjustmentValues,
  type IncomeTaxFormValues,
  type IncomeTaxReturnDto,
  type IncomeTaxViewDto,
} from "./income-tax-logic";

import {
  useIncomeTaxAction,
  useIncomeTaxCalculation,
  useIncomeTaxReturn,
  useIncomeTaxReturns,
  useIncomeTaxSettings,
  useSaveIncomeTaxDraft,
  useSaveIncomeTaxSettings,
} from "./income-tax.api";

const TABS = ["period", "returns", "rates"] as const;

type Tab = (typeof TABS)[number];

/*
 * ==========================================
 * INCOME TAX — /accounting/income-tax
 * ==========================================
 *
 * 2026-11-23 §2, an internal return (nothing
 * is filed anywhere):
 *  · Rates: the income tax rate (and an
 *    optional national contribution) — set
 *    by hand, no legal default.
 *  · Period: from–to, add-backs and
 *    deductions, a carried-forward loss and
 *    advance payments (typed by hand) → the
 *    figures and the entry approval will
 *    post → save as draft → approve.
 *  · Returns: the saved ones (draft,
 *    approved, voided).
 * Read: acc.trial-balance.view · prepare:
 * acc.period.update · approve / void:
 * acc.period.approve.
 */
export function IncomeTaxPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const can = {
    prepare: useCan(ACC.periodUpdate),
    approve: useCan(ACC.periodApprove),
  };

  const list =
    useListUrlState(["tab", "return"]);

  const {
    books,
    book,
    bookId,
    openBooks,
    setBook,
  } =
    useBookParam();

  const tab: Tab =
    (TABS as readonly string[]).includes(list.filters.tab ?? "") ? (list.filters.tab as Tab) : "period";

  const returnId =
    list.filters.return ?? null;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("incomeTax.title")}
        description={t("incomeTax.description")}
      />

      <InfoBanner
        tone="warning"
        icon={<Landmark />}
        title={t("incomeTax.internalTitle")}
        description={t("incomeTax.internalDescription")}
      />

      {books.isPending ? (
        <Skeleton className="h-10 w-64 rounded-input" />
      ) : books.isError ? (
        <AccountingLoadError
          error={books.error}
          onRetry={() => {
            void books.refetch();
          }}
        />
      ) : !book ? (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("incomeTax.noBook")}
          description={t("incomeTax.noBookHint")}
          action={
            <Link
              to="/accounting/books"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              {t("books.goToBooks")}
            </Link>
          }
        />
      ) : (
        <>
          <BookPicker
            id="income-tax-book"
            books={openBooks}
            value={book}
            onChange={(next) => {
              setBook(next);
              list.setFilter("return", null);
            }}
          />

          <Tabs
            dir={i18n.dir()}
            value={tab}
            onValueChange={(value) => list.setFilter("tab", value === "period" ? null : value)}
          >
            <TabsList aria-label={t("incomeTax.title")}>
              <TabsTrigger value="period">{t("incomeTax.tabs.period")}</TabsTrigger>
              <TabsTrigger value="returns">{t("incomeTax.tabs.returns")}</TabsTrigger>
              <TabsTrigger value="rates">{t("incomeTax.tabs.rates")}</TabsTrigger>
            </TabsList>
          </Tabs>

          {tab === "rates" ? (
            <RatesPanel
              key={bookId ?? "mother"}
              bookId={bookId}
              canEdit={can.prepare}
            />
          ) : tab === "returns" ? (
            <ReturnsPanel
              bookId={bookId}
              onOpen={(id) => list.setFilters({ tab: null, return: id })}
              onNew={() => list.setFilters({ tab: null, return: null })}
              canPrepare={can.prepare}
            />
          ) : (
            <PeriodPanel
              key={`${bookId ?? "mother"}|${returnId ?? "new"}`}
              bookId={bookId}
              returnId={returnId}
              can={can}
              onSaved={(id) => list.setFilters({ tab: null, return: id })}
              onNew={() => list.setFilter("return", null)}
              onRates={() => list.setFilters({ tab: "rates", return: null })}
            />
          )}
        </>
      )}
    </section>
  );
}

// ---------- the period: form, figures, entry ----------
function PeriodPanel({
  bookId,
  returnId,
  can,
  onSaved,
  onNew,
  onRates,
}: {
  bookId: string | null;
  returnId: string | null;
  can: { prepare: boolean; approve: boolean };
  onSaved: (id: string) => void;
  onNew: () => void;
  onRates: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const settings =
    useIncomeTaxSettings(bookId);

  const saved =
    useIncomeTaxReturn(returnId);

  const record =
    saved.data?.return ?? null;

  const [
    fresh,
  ] =
    useState(() => emptyForm(lastYear(todayDay())));

  const base: IncomeTaxFormValues | null =
    returnId ? (saved.data ? formFromView(saved.data) : null) : fresh;

  const [
    values,
    setValues,
  ] =
    useState<IncomeTaxFormValues | null>(null);

  const current =
    values ?? base;

  const dirty =
    Boolean(values && !sameForm(values, base));

  const actions =
    incomeTaxActions(record, can);

  const rateSet =
    settings.data?.configured === true;

  const body =
    current ? toIncomeTaxBody(current, bookId) : null;

  const debouncedBody =
    useDebouncedValue(body, 400);

  /*
   * A saved return shows what was saved; a
   * new period, or a draft being changed, is
   * worked out again (nothing saved).
   */
  const live =
    actions.edit && (!returnId || dirty);

  const calculation =
    useIncomeTaxCalculation(debouncedBody, live && rateSet);

  const view: IncomeTaxViewDto | undefined =
    live ? calculation.data : saved.data;

  const save =
    useSaveIncomeTaxDraft();

  const act =
    useIncomeTaxAction();

  const showError =
    useAccountingErrorToast();

  const [
    dialog,
    setDialog,
  ] =
    useState<"approve" | "void" | null>(null);

  const [
    reason,
    setReason,
  ] =
    useState("");

  const issues =
    current ? formIssues(current) : [];

  const set =
    (patch: Partial<IncomeTaxFormValues>) => setValues({ ...(current as IncomeTaxFormValues), ...patch });

  const setAdjustment =
    (key: string, patch: Partial<AdjustmentValues>) => set({ adjustments: (current?.adjustments ?? []).map((item) => (item.key === key ? { ...item, ...patch } : item)) });

  const issueFor =
    (field: string, key?: string) => {
      const issue = issues.find((item) => item.field === field && (!key || ("key" in item && item.key === key)));

      return issue ? t(issue.message) : undefined;
    };

  if (returnId && saved.isPending) {
    return <Skeleton className="h-96 rounded-card" />;
  }

  if (returnId && saved.isError) {
    return (
      <AccountingLoadError
        error={saved.error}
        onRetry={() => {
          void saved.refetch();
        }}
      />
    );
  }

  if (!current) {
    return null;
  }

  const editable =
    actions.edit;

  const calcCode =
    calculation.isError ? toApiError(calculation.error).code : null;

  const rows =
    figureRows(view?.computed);

  const preview =
    entryPreviewOf(view?.entry_preview);

  const net =
    netDueOf(view?.computed) ?? record?.net_due ?? null;

  const tax =
    taxOf(view?.computed) ?? record?.income_tax ?? null;

  const period =
    record ? returnPeriod(record) : { from: current.from, to: current.to };

  const onSave =
    () => {
      if (!body) return;

      save.mutate(body, {
        onSuccess: (result) => {
          toast.success(t("incomeTax.saved"));
          setValues(null);

          if (result.return?.id && result.return.id !== returnId) {
            onSaved(result.return.id);
          }
        },
        onError: showError,
      });
    };

  return (
    <div className="space-y-4">
      <LeavePageGuard when={dirty && editable} />

      {record && (
        <div className="flex flex-wrap items-center gap-3 rounded-card border border-border bg-surface px-4 py-3">
          <Badge variant={STATUS_TONE[record.status]}>{t(`incomeTax.status.${record.status}`)}</Badge>
          <span className="type-body-sm text-fg">{t("incomeTax.periodLine", { from: formatDay(period.from, locale), to: formatDay(period.to, locale) })}</span>
          {record.journal_entry_id && (
            <Link
              to={`/accounting/journal-entries/${record.journal_entry_id}`}
              className="type-body-sm text-brand-primary hover:underline"
            >
              {t("incomeTax.entryLink", { number: record.journal_entry_number ?? "" })}
            </Link>
          )}
          {record.void_reason && <span className="type-caption text-fg-secondary">{t("incomeTax.voidedBecause", { reason: record.void_reason })}</span>}
          <Button
            size="sm"
            variant="ghost"
            className="ms-auto"
            onClick={onNew}
          >
            <FilePlus2
              aria-hidden="true"
              className="size-4"
            />
            {t("incomeTax.newPeriod")}
          </Button>
        </div>
      )}

      {editable && settings.isSuccess && !rateSet && (
        <InfoBanner
          tone="warning"
          icon={<Percent />}
          title={t("incomeTax.rateMissing")}
          description={t("incomeTax.rateMissingHint")}
          action={
            <Button
              size="sm"
              variant="outline"
              onClick={onRates}
            >
              {t("incomeTax.setRates")}
            </Button>
          }
        />
      )}

      <section className="space-y-4 rounded-card border border-border bg-surface p-4">
        <h2 className="type-body font-semibold text-fg">{t("incomeTax.form.title")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="income-tax-from"
            label={t("incomeTax.form.from")}
            required
            error={issueFor("from") ?? issueFor("period")}
          >
            <Input
              id="income-tax-from"
              type="date"
              value={current.from}
              disabled={!editable || Boolean(record)}
              isInvalid={Boolean(issueFor("from") ?? issueFor("period"))}
              onChange={(event) => set({ from: event.target.value })}
            />
          </FormField>
          <FormField
            id="income-tax-to"
            label={t("incomeTax.form.to")}
            description={t("incomeTax.form.toHint")}
            required
            error={issueFor("to")}
          >
            <Input
              id="income-tax-to"
              type="date"
              value={current.to}
              disabled={!editable || Boolean(record)}
              isInvalid={Boolean(issueFor("to"))}
              onChange={(event) => set({ to: event.target.value })}
            />
          </FormField>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="type-body-sm font-semibold text-fg">{t("incomeTax.adjustments.title")}</h3>
              <p className="type-caption text-fg-secondary">{t("incomeTax.adjustments.hint")}</p>
            </div>
            {editable && (
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => set({ adjustments: [...current.adjustments, newAdjustment()] })}
              >
                <Plus
                  aria-hidden="true"
                  className="size-4"
                />
                {t("incomeTax.adjustments.add")}
              </Button>
            )}
          </div>
          {current.adjustments.length === 0 ? (
            <p className="rounded-card border border-dashed border-border px-4 py-3 type-body-sm text-fg-secondary">{t("incomeTax.adjustments.none")}</p>
          ) : (
            <ul className="space-y-3">
              {current.adjustments.map((item, index) => (
                <li
                  key={item.key}
                  className="space-y-3 rounded-card border border-border p-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <SegmentedControl
                      aria-label={t("incomeTax.adjustments.kind")}
                      dir={i18n.dir()}
                      value={item.kind}
                      disabled={!editable}
                      onValueChange={(kind) => setAdjustment(item.key, { kind: kind as AdjustmentKind })}
                      options={ADJUSTMENT_KINDS.map((kind) => ({ value: kind, label: t(`incomeTax.adjustments.kinds.${kind}`) }))}
                    />
                    {editable && (
                      <IconButton
                        type="button"
                        variant="ghost"
                        aria-label={t("incomeTax.adjustments.remove", { number: index + 1 })}
                        icon={<Trash2 />}
                        onClick={() => set({ adjustments: current.adjustments.filter((row) => row.key !== item.key) })}
                      />
                    )}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
                    <FormField
                      id={`income-tax-adj-label-${item.key}`}
                      label={t("incomeTax.adjustments.label")}
                      required
                      error={item.label.trim() || item.amount.trim() ? issueFor("adjustmentLabel", item.key) : undefined}
                    >
                      <Input
                        id={`income-tax-adj-label-${item.key}`}
                        value={item.label}
                        maxLength={200}
                        disabled={!editable}
                        placeholder={t(`incomeTax.adjustments.examples.${item.kind}`)}
                        onChange={(event) => setAdjustment(item.key, { label: event.target.value })}
                      />
                    </FormField>
                    <FormField
                      id={`income-tax-adj-amount-${item.key}`}
                      label={t("incomeTax.adjustments.amount")}
                      required
                      error={item.label.trim() || item.amount.trim() ? issueFor("adjustmentAmount", item.key) : undefined}
                    >
                      <Input
                        id={`income-tax-adj-amount-${item.key}`}
                        dir="ltr"
                        inputMode="decimal"
                        autoComplete="off"
                        value={item.amount}
                        disabled={!editable}
                        onChange={(event) => setAdjustment(item.key, { amount: event.target.value })}
                      />
                    </FormField>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="income-tax-loss"
            label={t("incomeTax.form.loss")}
            description={t("incomeTax.form.lossHint")}
            error={issueFor("lossCarriedForward")}
          >
            <Input
              id="income-tax-loss"
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={current.lossCarriedForward}
              disabled={!editable}
              isInvalid={Boolean(issueFor("lossCarriedForward"))}
              onChange={(event) => set({ lossCarriedForward: event.target.value })}
            />
          </FormField>
          <FormField
            id="income-tax-advance"
            label={t("incomeTax.form.advance")}
            description={t("incomeTax.form.advanceHint")}
            error={issueFor("advancePayments")}
          >
            <Input
              id="income-tax-advance"
              dir="ltr"
              inputMode="decimal"
              autoComplete="off"
              placeholder="0"
              value={current.advancePayments}
              disabled={!editable}
              isInvalid={Boolean(issueFor("advancePayments"))}
              onChange={(event) => set({ advancePayments: event.target.value })}
            />
          </FormField>
        </div>

        <FormField
          id="income-tax-notes"
          label={t("incomeTax.form.notes")}
          error={issueFor("notes")}
        >
          <Textarea
            id="income-tax-notes"
            rows={2}
            maxLength={1000}
            value={current.notes}
            disabled={!editable}
            onChange={(event) => set({ notes: event.target.value })}
          />
        </FormField>
      </section>

      {/* the rates couldn't be read: say so (never a silent page) */}
      {settings.isError ? (
        <AccountingLoadError
          error={settings.error}
          onRetry={() => {
            void settings.refetch();
          }}
        />
      ) : live && !rateSet ? null : live && calcCode === "INCOME_TAX_RATE_NOT_SET" ? (
        <InfoBanner
          tone="warning"
          icon={<Percent />}
          title={t("incomeTax.rateMissing")}
          description={t("incomeTax.rateMissingHint")}
        />
      ) : live && calcCode === "ACCOUNT_MAPPING_MISSING" ? (
        <MappingMissing bookId={bookId} />
      ) : live && calculation.isError ? (
        <AccountingLoadError
          error={calculation.error}
          onRetry={() => {
            void calculation.refetch();
          }}
        />
      ) : live && !body ? (
        <p className="rounded-card border border-dashed border-border px-4 py-6 text-center type-body-sm text-fg-secondary">{t("incomeTax.fixToSee")}</p>
      ) : !view ? (
        <Skeleton className="h-64 rounded-card" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <section
            aria-busy={live && calculation.isFetching}
            className="overflow-x-auto rounded-card border border-border bg-surface"
          >
            <h2 className="flex items-center justify-between gap-2 border-b border-border px-4 py-3 type-body-sm font-semibold text-fg">
              {t("incomeTax.figures.title")}
              {live && calculation.isFetching && <span className="type-caption font-normal text-fg-muted">{t("incomeTax.calculating")}</span>}
            </h2>
            <Table>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.key}>
                    <TableCell className={row.strong ? "font-semibold text-fg" : "text-fg-secondary"}>
                      {row.sign && (
                        <span
                          aria-hidden="true"
                          className="me-1 font-mono"
                        >
                          {row.sign === "+" ? "+" : "−"}
                        </span>
                      )}
                      {t(`incomeTax.figures.${row.key}`)}
                      {row.rate !== null && <span className="ms-1 type-caption text-fg-muted">({t("incomeTax.ratePercent", { rate: percentText(row.rate) })})</span>}
                    </TableCell>
                    <TableCell className="text-end">
                      <Amount
                        value={row.amount}
                        strong={row.strong}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {net !== null && (
              <p className={`border-t border-border px-4 py-3 type-body-sm ${netDueKind(net) === "credit" ? "text-success" : "text-fg-secondary"}`}>{t(`incomeTax.netKinds.${netDueKind(net)}`)}</p>
            )}
          </section>

          <section className="overflow-x-auto rounded-card border border-border bg-surface">
            <h2 className="border-b border-border px-4 py-3 type-body-sm font-semibold text-fg">
              {record?.status === "approved" ? t("incomeTax.entry.postedTitle") : t("incomeTax.entry.title")}
            </h2>
            {preview ? (
              <>
                <p className="px-4 pt-3 type-caption text-fg-secondary">{t("incomeTax.entry.dated", { date: formatDay(preview.date ?? period.to, locale) })}</p>
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("incomeTax.entry.account")}</TableHead>
                      <TableHead className="text-end">{t("incomeTax.entry.debit")}</TableHead>
                      <TableHead className="text-end">{t("incomeTax.entry.credit")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.lines.map((line, index) => (
                      <TableRow key={`${line.code}-${index}`}>
                        <TableCell>
                          <bdi
                            dir="ltr"
                            className="me-2 font-mono type-caption text-fg-muted"
                          >
                            {line.code}
                          </bdi>
                          <bdi>{line.name}</bdi>
                        </TableCell>
                        <TableCell className="text-end">
                          <Amount value={line.debit} />
                        </TableCell>
                        <TableCell className="text-end">
                          <Amount value={line.credit} />
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            ) : (
              <p className="px-4 py-6 type-body-sm text-fg-secondary">{Number(tax ?? 0) === 0 ? t("incomeTax.entry.noneZero") : t("incomeTax.entry.none")}</p>
            )}
          </section>
        </div>
      )}

      {record?.status === "approved" && netDueKind(net) === "due" && (
        <InfoBanner
          tone="info"
          icon={<Wallet />}
          title={t("incomeTax.pay.title")}
          description={t("incomeTax.pay.description")}
          action={
            <Link
              to={bookId ? `/accounting/cash-vouchers?book=${bookId}` : "/accounting/cash-vouchers"}
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              {t("incomeTax.pay.action")}
            </Link>
          }
        />
      )}

      {(actions.save || actions.approve || actions.void) && (
        <div className="flex flex-wrap items-center justify-end gap-2 rounded-card border border-border bg-surface px-4 py-3">
          {record?.status === "draft" && dirty && <span className="me-auto type-caption text-warning">{t("incomeTax.unsaved")}</span>}
          {actions.void && (
            <Button
              variant="destructive-outline"
              onClick={() => {
                setReason("");
                setDialog("void");
              }}
            >
              {t("incomeTax.void")}
            </Button>
          )}
          {actions.save && (
            <Button
              variant={actions.approve && !dirty ? "outline" : "primary"}
              disabled={!body || !rateSet || (Boolean(record) && !dirty)}
              isLoading={save.isPending}
              loadingText={t("common.saving")}
              onClick={onSave}
            >
              {t("incomeTax.saveDraft")}
            </Button>
          )}
          {actions.approve && (
            <Button
              disabled={dirty}
              onClick={() => setDialog("approve")}
            >
              <CheckCircle2
                aria-hidden="true"
                className="size-4"
              />
              {t("incomeTax.approve")}
            </Button>
          )}
        </div>
      )}
      {actions.approve && dirty && <p className="type-caption text-fg-secondary">{t("incomeTax.saveBeforeApprove")}</p>}
      {!record && actions.save && <p className="type-caption text-fg-secondary">{t("incomeTax.previewHint")}</p>}

      {dialog && record && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t(`incomeTax.confirm.${dialog}.title`)}
          description={dialog === "approve" ? t("incomeTax.confirm.approve.description", { date: formatDay(period.to, locale) }) : t(`incomeTax.confirm.void.${record.status === "approved" ? "descriptionApproved" : "descriptionDraft"}`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`incomeTax.confirm.${dialog}.action`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={dialog === "void" ? "destructive" : "primary"}
          confirmDisabled={dialog === "void" && reason.trim().length < 3}
          onConfirm={async () => {
            await act.mutateAsync({ id: record.id, action: dialog, reason: reason.trim() });
            toast.success(t(`incomeTax.confirm.${dialog}.done`));
          }}
          onConfirmError={showError}
        >
          {dialog === "void" && (
            <FormField
              id="income-tax-void-reason"
              label={t("incomeTax.voidReason")}
              description={t("incomeTax.voidReasonHint")}
              required
            >
              <Textarea
                id="income-tax-void-reason"
                rows={2}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
              />
            </FormField>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}

/*
 * A book made "from scratch" may lack the two
 * system accounts the entry needs
 * (ACCOUNT_MAPPING_MISSING).
 */
function MappingMissing({
  bookId,
}: {
  bookId: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <InfoBanner
      tone="warning"
      icon={<Link2 />}
      title={t("incomeTax.mappingMissing")}
      description={t("incomeTax.mappingMissingHint")}
      action={
        <Link
          to={bookId ? `/accounting/mappings?book=${bookId}` : "/accounting/mappings"}
          className={buttonVariants({ size: "sm", variant: "outline" })}
        >
          {t("accounts.unmapped.action")}
        </Link>
      }
    />
  );
}

// ---------- saved returns ----------
function ReturnsPanel({
  bookId,
  onOpen,
  onNew,
  canPrepare,
}: {
  bookId: string | null;
  onOpen: (id: string) => void;
  onNew: () => void;
  canPrepare: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const returns =
    useIncomeTaxReturns(bookId);

  if (returns.isPending) {
    return <Skeleton className="h-48 rounded-card" />;
  }

  if (returns.isError) {
    return (
      <AccountingLoadError
        error={returns.error}
        onRetry={() => {
          void returns.refetch();
        }}
      />
    );
  }

  const rows =
    sortReturns(returns.data);

  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-card border border-dashed border-border px-4 py-10 text-center">
        <ReceiptText
          aria-hidden="true"
          className="size-6 text-fg-muted"
        />
        <p className="type-body font-semibold text-fg">{t("incomeTax.returns.empty")}</p>
        <p className="type-body-sm text-fg-secondary">{t("incomeTax.returns.emptyHint")}</p>
        {canPrepare && <Button onClick={onNew}>{t("incomeTax.newPeriod")}</Button>}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("incomeTax.returns.period")}</TableHead>
            <TableHead>{t("incomeTax.returns.status")}</TableHead>
            <TableHead className="text-end">{t("incomeTax.figures.taxableProfit")}</TableHead>
            <TableHead className="text-end">{t("incomeTax.figures.incomeTax")}</TableHead>
            <TableHead className="text-end">{t("incomeTax.figures.netDue")}</TableHead>
            <TableHead>{t("incomeTax.returns.entry")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row: IncomeTaxReturnDto) => {
            const period = returnPeriod(row);

            return (
              <TableRow key={row.id}>
                <TableCell>
                  <button
                    type="button"
                    className="rounded-sm text-start font-semibold text-brand-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    onClick={() => onOpen(row.id)}
                  >
                    {t("incomeTax.periodLine", { from: formatDay(period.from, locale), to: formatDay(period.to, locale) })}
                  </button>
                </TableCell>
                <TableCell>
                  <Badge variant={STATUS_TONE[row.status]}>{t(`incomeTax.status.${row.status}`)}</Badge>
                </TableCell>
                <TableCell className="text-end">{row.taxable_profit != null ? <Amount value={row.taxable_profit} /> : "—"}</TableCell>
                <TableCell className="text-end">{row.income_tax != null ? <Amount value={row.income_tax} /> : "—"}</TableCell>
                <TableCell className="text-end">{row.net_due != null ? <Amount value={row.net_due} strong /> : "—"}</TableCell>
                <TableCell>
                  {row.journal_entry_id ? (
                    <Link
                      dir="ltr"
                      to={`/accounting/journal-entries/${row.journal_entry_id}`}
                      className="text-brand-primary hover:underline"
                    >
                      {row.journal_entry_number ?? t("incomeTax.returns.openEntry")}
                    </Link>
                  ) : (
                    <span className="text-fg-muted">—</span>
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

// ---------- rates ----------
function RatesPanel({
  bookId,
  canEdit,
}: {
  bookId: string | null;
  canEdit: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const settings =
    useIncomeTaxSettings(bookId);

  const saveSettings =
    useSaveIncomeTaxSettings();

  const showError =
    useAccountingErrorToast();

  const base = {
    incomeTaxRate: percentText(settings.data?.income_tax_rate),
    nationalRate: percentText(settings.data?.national_contribution_rate),
  };

  const [
    values,
    setValues,
  ] =
    useState<typeof base | null>(null);

  const current =
    values ?? base;

  const dirty =
    Boolean(values && (values.incomeTaxRate.trim() !== base.incomeTaxRate || values.nationalRate.trim() !== base.nationalRate));

  const body =
    toSettingsBody(current, bookId);

  const rateError =
    values ? rateIssue(current.incomeTaxRate, true) : null;

  const nationalError =
    rateIssue(current.nationalRate, false);

  if (settings.isPending) {
    return <Skeleton className="h-48 rounded-card" />;
  }

  if (settings.isError) {
    return (
      <AccountingLoadError
        error={settings.error}
        onRetry={() => {
          void settings.refetch();
        }}
      />
    );
  }

  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4">
      <LeavePageGuard when={dirty} />
      <div>
        <h2 className="type-body font-semibold text-fg">{t("incomeTax.rates.title")}</h2>
        <p className="type-body-sm text-fg-secondary">{t("incomeTax.rates.description")}</p>
      </div>
      {!settings.data?.configured && (
        <InfoBanner
          tone="warning"
          icon={<Percent />}
          title={t("incomeTax.rateMissing")}
          description={t("incomeTax.rates.noDefault")}
        />
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="income-tax-rate"
          label={t("incomeTax.rates.incomeTax")}
          description={t("incomeTax.rates.percentHint")}
          required
          error={rateError ? t(rateError) : undefined}
        >
          <Input
            id="income-tax-rate"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            value={current.incomeTaxRate}
            disabled={!canEdit}
            isInvalid={Boolean(rateError)}
            onChange={(event) => setValues({ ...current, incomeTaxRate: event.target.value })}
          />
        </FormField>
        <FormField
          id="income-tax-national"
          label={t("incomeTax.rates.national")}
          description={t("incomeTax.rates.nationalHint")}
          error={nationalError ? t(nationalError) : undefined}
        >
          <Input
            id="income-tax-national"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            value={current.nationalRate}
            disabled={!canEdit}
            isInvalid={Boolean(nationalError)}
            onChange={(event) => setValues({ ...current, nationalRate: event.target.value })}
          />
        </FormField>
      </div>
      {canEdit && (
        <div className="flex justify-end">
          <Button
            disabled={!body || !dirty}
            isLoading={saveSettings.isPending}
            loadingText={t("common.saving")}
            onClick={() => {
              if (!body) return;

              saveSettings.mutate(body, {
                onSuccess: () => {
                  toast.success(t("incomeTax.rates.saved"));
                  setValues(null);
                },
                onError: showError,
              });
            }}
          >
            {t("incomeTax.rates.save")}
          </Button>
        </div>
      )}
      {settings.data?.configured && !canEdit && <p className="type-caption text-fg-secondary">{t("incomeTax.rates.readOnly")}</p>}
    </section>
  );
}

