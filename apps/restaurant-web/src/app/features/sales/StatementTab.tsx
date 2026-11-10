import {
  useState,
} from "react";

import {
  Download,
  Mail,
  Printer,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  addDays,
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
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
} from "../../templates/FormSheet";

import {
  exportStatement,
  SAL,
  useSendStatement,
  useStatement,
  type SalCustomer,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useDay,
  usePrintContext,
  useToday,
} from "./sales-hooks";

import {
  customerNameOf,
  rangeProblem,
  runningBalances,
  sendStatementProblem,
  statementSendFailureKey,
  statementFileName,
  STATEMENT_FORMATS,
  type StatementFormat,
} from "./sales-logic";

import {
  printStatement,
} from "./sales-print";

import {
  Money,
} from "./sales-ui";

import {
  fromUnits,
} from "../../lib/money";

/*
 * ==========================================
 * CUSTOMER STATEMENT (§10, W6 §5.1)
 * ==========================================
 *
 * Up to 24 months. Print here; export CSV or
 * Excel; send by email — the server answers
 * sent or failed, never assume it went.
 */
export function StatementTab({
  customer,
}: {
  customer: SalCustomer;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const day = useDay();
  const today = useToday();
  const showError = useSalErrorToast();
  const printContext = usePrintContext();
  const canExport = useCan(SAL.statementExport);
  const [from, setFrom] = useState(() => addDays(today, -90));
  const [to, setTo] = useState(today);
  const [format, setFormat] = useState<StatementFormat>("xlsx");
  const [sending, setSending] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = rangeProblem(from, to);
  const params = { date_from: from, date_to: to };
  const query = useStatement(customer.id, params, !problem);
  const data = query.data && !query.isPlaceholderData ? query.data : undefined;
  const balances = data ? runningBalances(data.opening_balance, data.rows) : [];
  const name = customerNameOf(customer, language);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <FormField id="st-from" label={t("fields.from")}>
          <Input id="st-from" type="date" dir="ltr" value={from} max={to} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="st-to" label={t("fields.to")}>
          <Input id="st-to" type="date" dir="ltr" value={to} min={from} onChange={(event) => setTo(event.target.value)} />
        </FormField>
        <div className="ms-auto flex flex-wrap gap-2">
          <Button variant="outline" disabled={!data} onClick={() => data && printStatement(data, { from, to }, printContext({ branchId: null, customerName: name }))}>
            <Printer aria-hidden="true" className="size-4" />
            {t("common.print")}
          </Button>
          {canExport && (
            <>
              <div className="w-28">
                <Select aria-label={t("statement.format")} dir={i18n.dir()} value={format} onValueChange={(value) => setFormat(value as StatementFormat)} options={STATEMENT_FORMATS.map((value) => ({ value, label: t(`statement.formats.${value}`) }))} />
              </div>
              <Button
                variant="outline"
                disabled={Boolean(problem)}
                isLoading={busy}
                onClick={() => {
                  setBusy(true);
                  exportStatement(customer.id, { ...params, format }, statementFileName(customer.customer_no ?? "", from, to, format))
                    .then(() => toast.success(t("statement.exported")))
                    .catch(showError)
                    .finally(() => setBusy(false));
                }}
              >
                <Download aria-hidden="true" className="size-4" />
                {t("common.export")}
              </Button>
              <Button variant="outline" disabled={Boolean(problem)} onClick={() => setSending(true)}>
                <Mail aria-hidden="true" className="size-4" />
                {t("statement.send")}
              </Button>
            </>
          )}
        </div>
      </div>

      {problem ? (
        <InfoBanner tone="warning" title={t(problem)} />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !data ? (
        <Skeleton className="h-64 w-full" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-card border border-border p-3">
              <p className="type-caption text-fg-secondary">{t("statement.opening")}</p>
              <p className="type-body font-semibold text-fg"><Money value={data.opening_balance ?? "0"} /></p>
            </div>
            <div className="rounded-card border border-border p-3">
              <p className="type-caption text-fg-secondary">{t("statement.closing")}</p>
              <p className="type-body font-semibold text-fg"><Money value={data.closing_balance ?? (balances.length ? fromUnits(balances[balances.length - 1] ?? 0n) : data.opening_balance ?? "0")} /></p>
            </div>
          </div>
          {data.rows.length === 0 ? (
            <EmptyState title={t("statement.empty")} />
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("fields.date")}</TableHead>
                    <TableHead>{t("fields.document")}</TableHead>
                    <TableHead>{t("fields.description")}</TableHead>
                    <TableHead className="text-end">{t("statement.debit")}</TableHead>
                    <TableHead className="text-end">{t("statement.credit")}</TableHead>
                    <TableHead className="text-end">{t("statement.balance")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.rows.map((row, index) => (
                    <TableRow key={`${row.doc_no ?? "row"}-${index}`}>
                      <TableCell>{day(row.date ?? row.doc_date)}</TableCell>
                      <TableCell dir="ltr">{row.doc_no ?? row.reference ?? "—"}</TableCell>
                      <TableCell>{row.description ?? (row.doc_type || row.type ? t(`statementType.${row.doc_type ?? row.type}`, { defaultValue: t("statementType.other") }) : "—")}</TableCell>
                      <TableCell className="text-end"><Money value={row.debit ?? null} /></TableCell>
                      <TableCell className="text-end"><Money value={row.credit ?? null} /></TableCell>
                      <TableCell className="text-end font-medium"><Money value={fromUnits(balances[index] ?? 0n)} /></TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </>
      )}

      {sending && <SendStatementSheet customerId={customer.id} from={from} to={to} defaultFormat={format} onClose={() => setSending(false)} />}
    </div>
  );
}

function SendStatementSheet({
  customerId,
  from,
  to,
  defaultFormat,
  onClose,
}: {
  customerId: string;
  from: string;
  to: string;
  defaultFormat: StatementFormat;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const send = useSendStatement();
  const [email, setEmail] = useState("");
  const [format, setFormat] = useState<StatementFormat>(defaultFormat);
  const [tried, setTried] = useState(false);
  const problem = sendStatementProblem(email);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("statement.sendTitle")}
      description={t("statement.sendHint")}
      submitLabel={t("statement.send")}
      isSubmitting={send.isPending}
      isDirty={Boolean(email)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          const reply = await send.mutateAsync({ id: customerId, body: { email: email.trim() || undefined, format, date_from: from, date_to: to } });

          if (reply?.status === "sent") {
            toast.success(t("statement.sent", { email: reply.email ?? email }));
            onClose();
          } else {
            toast.error(t("statement.sendFailed"));
          }
        } catch (error) {
          const failure = statementSendFailureKey(toApiError(error));

          if (failure) toast.error(t(failure));
          else showError(error);
        }
      }}
    >
      <FormField id="st-email" label={t("fields.email")} description={t("statement.emailHint")} error={tried && problem ? t(problem) : undefined}>
        <Input id="st-email" type="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} />
      </FormField>
      <FormField id="st-format" label={t("statement.format")}>
        <Select aria-label={t("statement.format")} dir={i18n.dir()} value={format} onValueChange={(value) => setFormat(value as StatementFormat)} options={STATEMENT_FORMATS.map((value) => ({ value, label: t(`statement.formats.${value}`) }))} />
      </FormField>
    </FormSheet>
  );
}
