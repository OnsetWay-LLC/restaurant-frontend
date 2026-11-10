import {
  useState,
  type ReactNode,
} from "react";

import {
  CheckCircle2,
  Download,
  History,
  Scale,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  Amount,
} from "../components/accounting-ui";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  calendarTone,
  looksLikeId,
  OUTPUT_FORMATS,
  PAYMENT_TONE,
  paymentBody,
  paymentProblems,
  pickLabel,
  reconTone,
  type PaymentState,
} from "../tax-engine/tax-engine-logic";

import {
  downloadReturnOutput,
  useFilingCalendar,
  useFilingReconciliation,
  useReturnAction,
  useReturnChain,
  useReturnDiff,
  useReturnEvents,
  type LatePenalty,
  type OutputLedgerSummary,
  type ReturnPayment,
} from "./tax-return.api";

const useAcc = () => useTranslation("restaurant/accounting").t;

const locale = () => i18n.resolvedLanguage ?? "en";

/*
 * ==========================================
 * T2 §2 — PAYMENT + LATE PENALTY (approved)
 * ==========================================
 */
export function PaymentPanel({
  returnId,
  payment,
  penalty,
  canPay,
}: {
  returnId: string;
  payment: ReturnPayment | null | undefined;
  penalty: LatePenalty | null | undefined;
  canPay: boolean;
}) {
  const t = useAcc();
  const [open, setOpen] = useState(false);

  if (!payment && !penalty) return null;

  const state = payment?.state as PaymentState | undefined;

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-body-sm font-semibold text-fg">{t("taxReturn.payment.title")}</h2>
        {state && <Badge variant={PAYMENT_TONE[state] ?? "neutral"}>{t(`taxReturn.payment.states.${state}`, { defaultValue: t("taxReturn.payment.states.unknown") })}</Badge>}
      </div>
      {payment && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Fact label={t("taxReturn.netPayable")} value={<Amount value={payment.net_payable} />} />
          <Fact label={t("taxReturn.payment.paid")} value={<Amount value={payment.paid_amount} />} />
          <Fact label={t("taxReturn.payment.remaining")} value={<Amount value={payment.remaining} strong />} />
          <Fact label={t("taxReturn.payment.paidOn")} value={payment.paid_on ? formatDay(payment.paid_on, locale()) : "—"} />
        </dl>
      )}
      {payment?.payment_reference && <p className="type-caption text-fg-secondary">{t("taxReturn.payment.reference", { reference: payment.payment_reference })}</p>}
      {penalty && Number(penalty.amount) > 0 && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("taxReturn.payment.penaltyTitle")}
          description={t("taxReturn.payment.penalty", { weeks: penalty.weeks_late, days: penalty.days_late, rate: penalty.rate_per_week, amount: penalty.amount })}
        />
      )}
      {canPay && (state === "unpaid" || state === "partial") && (
        <Button size="sm" onClick={() => setOpen(true)}>
          {t("taxReturn.payment.record")}
        </Button>
      )}
      {open && <PaymentSheet returnId={returnId} remaining={payment?.remaining ?? null} onClose={() => setOpen(false)} />}
    </section>
  );
}

function PaymentSheet({ returnId, remaining, onClose }: { returnId: string; remaining: string | null; onClose: () => void }) {
  const t = useAcc();
  const act = useReturnAction();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState({ amount: remaining && Number(remaining) > 0 ? remaining : "", paidOn: todayDay(), reference: "" });
  const [tried, setTried] = useState(false);
  const problems = paymentProblems(values, remaining, todayDay());

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxReturn.payment.record")}
      description={t("taxReturn.payment.recordHint")}
      submitLabel={t("taxReturn.payment.save")}
      isSubmitting={act.isPending}
      isDirty
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await act.mutateAsync({ id: returnId, action: "record-payment", payment: paymentBody(values) });
          toast.success(t("taxReturn.payment.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="tr-pay-amount" label={t("taxReturn.payment.amount")} required error={tried && problems.amount ? t(problems.amount) : undefined}>
        <Input id="tr-pay-amount" dir="ltr" inputMode="decimal" value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} />
      </FormField>
      <FormField id="tr-pay-date" label={t("taxReturn.payment.paidOn")} required error={tried && problems.paidOn ? t(problems.paidOn) : undefined}>
        <Input id="tr-pay-date" type="date" dir="ltr" max={todayDay()} value={values.paidOn} onChange={(event) => setValues({ ...values, paidOn: event.target.value })} />
      </FormField>
      <FormField id="tr-pay-ref" label={t("taxReturn.payment.referenceLabel")}>
        <Input id="tr-pay-ref" dir="ltr" maxLength={100} autoComplete="off" value={values.reference} onChange={(event) => setValues({ ...values, reference: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="type-body-sm font-medium text-fg">{value}</dd>
    </div>
  );
}

/*
 * ==========================================
 * ACC addendum §2.4 — SALES SIDE FROM THE
 * OUTPUT TAX LEDGER (computed.output_ledger)
 * ==========================================
 */
export function OutputLedgerPanel({ ledger }: { ledger: OutputLedgerSummary | null | undefined }) {
  const t = useAcc();

  if (!ledger) return null;

  const status = ledger.reconciliation_status ?? "";

  return (
    <section className="space-y-3 rounded-card border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="type-body-sm font-semibold text-fg">{t("taxReturn.outputLedger.title")}</h2>
        {status && <Badge variant={reconTone(status)}>{t(`outputTax.reconStatus.${status}`, { defaultValue: t("outputTax.reconStatus.unknown") })}</Badge>}
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Fact label={t("taxReturn.outputLedger.documents")} value={ledger.documents ?? "—"} />
        <Fact label={t("outputTax.columns.zero_rated")} value={<Amount value={ledger.zero_rated ?? null} />} />
        <Fact label={t("outputTax.columns.exempt")} value={<Amount value={ledger.exempt ?? null} />} />
        <Fact label={t("taxReturn.outputLedger.reportTax")} value={<Amount value={ledger.report_tax ?? null} />} />
        <Fact label={t("outputTax.recon.gl_output_vat")} value={<Amount value={ledger.gl_output_vat ?? null} />} />
        <Fact label={t("outputTax.recon.difference")} value={<Amount value={ledger.difference ?? null} />} />
        <Fact label={t("outputTax.recon.documents_rounding")} value={<Amount value={ledger.documents_rounding ?? null} />} />
        <Fact label={t("outputTax.recon.other_gl_movements")} value={<Amount value={ledger.other_gl_movements ?? null} />} />
      </dl>
      {(ledger.by_rate ?? []).length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {(ledger.by_rate ?? []).map((row) => (
            <li key={row.rate} className="rounded-input border border-border px-2 py-1 type-caption text-fg-secondary">
              {t("taxReturn.rateLine", { rate: row.rate })} · <Amount value={row.value} /> · <Amount value={row.tax} />
            </li>
          ))}
        </ul>
      )}
      {ledger.unknown && Number(ledger.unknown.value) !== 0 && (
        <InfoBanner tone="danger" icon={<TriangleAlert />} title={t("taxReturn.outputLedger.unknownTitle")} description={t("taxReturn.outputLedger.unknown", { count: ledger.unknown.lines })} />
      )}
      {ledger.tax_on_non_taxable && Number(ledger.tax_on_non_taxable) !== 0 && (
        <p className="type-caption text-warning">{t("taxReturn.outputLedger.taxOnNonTaxable")}</p>
      )}
    </section>
  );
}

/*
 * ==========================================
 * T2 §3 — OFFICIAL OUTPUT (pdf / xlsx / docx /
 * csv / html)
 * ==========================================
 */
export function OutputButton({ returnId }: { returnId: string }) {
  const t = useAcc();
  const showError = useAccountingErrorToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [format, setFormat] = useState<string>("pdf");
  const [lang, setLang] = useState(locale().startsWith("ar") ? "ar" : "en");
  const [detail, setDetail] = useState<"form" | "full">("form");

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Download aria-hidden="true" className="size-4" />
        {t("taxReturn.output.button")}
      </Button>
      {open && (
        <FormSheet
          open
          onOpenChange={() => setOpen(false)}
          title={t("taxReturn.output.title")}
          description={t("taxReturn.output.hint")}
          submitLabel={t("taxReturn.output.download")}
          isSubmitting={busy}
          isDirty={false}
          size="sm"
          onSubmit={async () => {
            setBusy(true);

            try {
              await downloadReturnOutput(returnId, { format, lang, detail });
              setOpen(false);
            } catch (error) {
              showError(error);
            } finally {
              setBusy(false);
            }
          }}
        >
          <FormField id="tr-out-format" label={t("taxReturn.output.format")}>
            <Select aria-label={t("taxReturn.output.format")} dir={i18n.dir()} value={format} onValueChange={setFormat} options={OUTPUT_FORMATS.map((value) => ({ value, label: t(`taxReturn.output.formats.${value}`) }))} />
          </FormField>
          <FormField id="tr-out-lang" label={t("taxReturn.output.language")}>
            <Select aria-label={t("taxReturn.output.language")} dir={i18n.dir()} value={lang} onValueChange={setLang} options={[{ value: "ar", label: t("taxReturn.output.languages.ar") }, { value: "en", label: t("taxReturn.output.languages.en") }]} />
          </FormField>
          <FormField id="tr-out-detail" label={t("taxReturn.output.detail")}>
            <Select aria-label={t("taxReturn.output.detail")} dir={i18n.dir()} value={detail} onValueChange={(value) => setDetail(value === "full" ? "full" : "form")} options={[{ value: "form", label: t("taxReturn.output.details.form") }, { value: "full", label: t("taxReturn.output.details.full") }]} />
          </FormField>
        </FormSheet>
      )}
    </>
  );
}

/*
 * ==========================================
 * T2 §4 — EVENTS, AMENDMENT CHAIN, DIFF
 * ==========================================
 */
export function HistoryPanel({ returnId, amends, onOpen }: { returnId: string | null; amends: boolean; onOpen: (id: string) => void }) {
  const t = useAcc();
  const events = useReturnEvents(returnId);
  const chain = useReturnChain(returnId);
  const diff = useReturnDiff(returnId, amends);
  const language = locale();

  if (!returnId) return <p className="rounded-card border border-border bg-surface px-4 py-6 type-body-sm text-fg-secondary">{t("taxReturn.history.saveFirst")}</p>;

  return (
    <div className="space-y-4">
      {(chain.data ?? []).length > 1 && (
        <section className="space-y-2 rounded-card border border-border bg-surface p-4">
          <h2 className="type-body-sm font-semibold text-fg">{t("taxReturn.history.chain")}</h2>
          <ol className="space-y-1">
            {(chain.data ?? []).map((item, index) => (
              <li key={item.id} className="flex flex-wrap items-center gap-2 type-body-sm">
                <Button size="sm" variant={item.id === returnId ? "primary" : "ghost"} onClick={() => onOpen(item.id)}>
                  {index === 0 ? t("taxReturn.history.original") : t("taxReturn.history.amendmentNo", { n: index })}
                </Button>
                <Badge variant={item.status === "approved" ? "success" : "neutral"}>{t(`taxReturn.status.${item.status}`, { defaultValue: item.status })}</Badge>
                <Amount value={item.net_payable} />
                {item.filing_reference && <span className="type-caption text-fg-secondary">{t("taxReturn.filed", { reference: item.filing_reference })}</span>}
              </li>
            ))}
          </ol>
        </section>
      )}

      {amends && (
        <section className="overflow-x-auto rounded-card border border-border bg-surface">
          <h2 className="border-b border-border px-4 py-3 type-body-sm font-semibold text-fg">{t("taxReturn.history.diff")}</h2>
          {diff.isPending ? (
            <Skeleton className="m-4 h-20" />
          ) : !diff.data || diff.data.changes.length === 0 ? (
            <p className="px-4 py-4 type-body-sm text-fg-secondary">{t("taxReturn.history.noChanges")}</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxReturn.box")}</TableHead>
                  <TableHead>{t("taxReturn.history.column")}</TableHead>
                  <TableHead className="text-end">{t("taxReturn.history.before")}</TableHead>
                  <TableHead className="text-end">{t("taxReturn.history.after")}</TableHead>
                  <TableHead className="text-end">{t("taxReturn.history.delta")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {diff.data.changes.map((row) => (
                  <TableRow key={`${row.box}-${row.column}`}>
                    <TableCell>{pickLabel(row.label_ar, row.label_en, language, row.box)}</TableCell>
                    <TableCell>{t(`taxReturn.${row.column}`)}</TableCell>
                    <TableCell className="text-end"><Amount value={row.before} /></TableCell>
                    <TableCell className="text-end"><Amount value={row.after} /></TableCell>
                    <TableCell className="text-end"><Amount value={row.delta} strong /></TableCell>
                  </TableRow>
                ))}
                <TableRow>
                  <TableCell colSpan={2} className="font-semibold">{t("taxReturn.netPayable")}</TableCell>
                  <TableCell className="text-end"><Amount value={diff.data.net_payable.before} /></TableCell>
                  <TableCell className="text-end"><Amount value={diff.data.net_payable.after} /></TableCell>
                  <TableCell className="text-end"><Amount value={diff.data.net_payable.delta} strong /></TableCell>
                </TableRow>
              </TableBody>
            </Table>
          )}
        </section>
      )}

      <section className="space-y-2 rounded-card border border-border bg-surface p-4">
        <h2 className="flex items-center gap-2 type-body-sm font-semibold text-fg">
          <History aria-hidden="true" className="size-4" />
          {t("taxReturn.history.events")}
        </h2>
        {events.isPending ? (
          <Skeleton className="h-20" />
        ) : (events.data ?? []).length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("taxReturn.history.noEvents")}</p>
        ) : (
          <ol className="space-y-2 border-s border-border ps-4">
            {(events.data ?? []).map((row, index) => (
              <li key={`${row.event}-${row.occurred_at}-${index}`} className="type-body-sm">
                <span className="font-medium text-fg">{t(`taxReturn.history.eventNames.${row.event}`, { defaultValue: t("taxReturn.history.eventNames.other") })}</span>
                <span className="ms-2 type-caption text-fg-secondary">
                  {formatDay(row.occurred_at.slice(0, 10), language)}
                  {row.actor && !looksLikeId(row.actor) ? ` · ${row.actor}` : ""}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

/*
 * ==========================================
 * T2 §4 — RECONCILIATION WITH THE LEDGER
 * ==========================================
 */
export function ReconciliationPanel({ form, from, to, bookId }: { form: string; from: string; to: string; bookId: string | null }) {
  const t = useAcc();
  const recon = useFilingReconciliation({ form, from, to, bookId }, true);
  const language = locale();

  if (recon.isPending) return <Skeleton className="h-40 rounded-card" />;
  if (!recon.data) return <p className="rounded-card border border-border bg-surface px-4 py-6 type-body-sm text-fg-secondary">{t("taxReturn.recon.unavailable")}</p>;

  return (
    <div className="space-y-3">
      <p className="flex items-center gap-2 type-caption text-fg-secondary">
        <Scale aria-hidden="true" className="size-4" />
        {t(`taxReturn.recon.basis.${recon.data.basis}`, { defaultValue: "" })}
      </p>
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("taxReturn.item")}</TableHead>
              <TableHead className="text-end">{t("taxReturn.recon.ledger")}</TableHead>
              <TableHead className="text-end">{t("taxReturn.recon.return")}</TableHead>
              <TableHead className="text-end">{t("taxReturn.recon.difference")}</TableHead>
              <TableHead>{t("taxReturn.recon.status")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {recon.data.rows.map((row) => (
              <TableRow key={row.key}>
                <TableCell>
                  <p className="type-body-sm text-fg">{pickLabel(row.label_ar, row.label_en, language, t(`taxReturn.recon.rows.${row.key}`, { defaultValue: row.key }))}</p>
                  {row.status === "differs" && <p className="type-caption text-fg-muted">{t(`taxReturn.recon.hints.${row.key}`, { defaultValue: t("taxReturn.recon.hints.generic") })}</p>}
                </TableCell>
                <TableCell className="text-end"><Amount value={row.ledger} /></TableCell>
                <TableCell className="text-end"><Amount value={row.return} /></TableCell>
                <TableCell className="text-end"><Amount value={row.difference} strong /></TableCell>
                <TableCell>
                  {row.status === "matched" ? (
                    <span className="inline-flex items-center gap-1 type-caption text-success"><CheckCircle2 aria-hidden="true" className="size-4" />{t("taxReturn.recon.matched")}</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 type-caption text-warning"><TriangleAlert aria-hidden="true" className="size-4" />{t("taxReturn.recon.differs")}</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}

/*
 * ==========================================
 * T2 §4 — FILING CALENDAR
 * ==========================================
 */
export function CalendarPanel({ form, bookId, onOpen }: { form: string; bookId: string | null; onOpen: (id: string) => void }) {
  const t = useAcc();
  const [year, setYear] = useState(new Date().getFullYear());
  const calendar = useFilingCalendar({ year, templateCode: form, bookId }, true);
  const language = locale();
  const years = [year - 2, year - 1, year, year + 1].filter((value, index, all) => all.indexOf(value) === index);

  return (
    <div className="space-y-3">
      <FormField id="tr-cal-year" label={t("taxReturn.calendar.year")} className="gap-1 sm:w-40">
        <Select aria-label={t("taxReturn.calendar.year")} dir={i18n.dir()} value={String(year)} onValueChange={(value) => setYear(Number(value))} options={years.map((value) => ({ value: String(value), label: String(value) }))} />
      </FormField>
      {calendar.isPending ? (
        <Skeleton className="h-40 rounded-card" />
      ) : !calendar.data ? (
        <p className="rounded-card border border-border bg-surface px-4 py-6 type-body-sm text-fg-secondary">{t("taxReturn.calendar.notConfigured")}</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("taxReturn.calendar.period")}</TableHead>
                <TableHead>{t("taxReturn.calendar.due")}</TableHead>
                <TableHead>{t("taxReturn.recon.status")}</TableHead>
                <TableHead className="text-end">{t("taxReturn.netPayable")}</TableHead>
                <TableHead className="text-end">{t("taxReturn.calendar.penalty")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {calendar.data.periods.map((row) => (
                <TableRow key={row.from}>
                  <TableCell>
                    {row.return_id ? (
                      <button type="button" className="font-medium text-fg underline-offset-4 hover:underline focus-visible:underline" onClick={() => onOpen(row.return_id!)}>
                        {formatDay(row.from, language)} – {formatDay(row.to, language)}
                      </button>
                    ) : (
                      <span>{formatDay(row.from, language)} – {formatDay(row.to, language)}</span>
                    )}
                  </TableCell>
                  <TableCell>
                    {formatDay(row.due_date, language)}
                    {row.days_to_due !== null && row.state !== "paid" && row.state !== "superseded" && (
                      <span className={`ms-2 type-caption ${row.overdue ? "text-danger" : "text-fg-secondary"}`}>
                        {row.overdue ? t("taxReturn.calendar.overdue") : t("taxReturn.calendar.daysLeft", { count: row.days_to_due })}
                      </span>
                    )}
                  </TableCell>
                  <TableCell><Badge variant={calendarTone(row.state, row.overdue)}>{t(`taxReturn.calendar.states.${row.state}`, { defaultValue: t("taxReturn.calendar.states.not_started") })}</Badge></TableCell>
                  <TableCell className="text-end"><Amount value={row.net_payable} /></TableCell>
                  <TableCell className="text-end">{row.late_penalty && Number(row.late_penalty.amount) > 0 ? <Amount value={row.late_penalty.amount} /> : <span className="text-fg-muted">—</span>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
