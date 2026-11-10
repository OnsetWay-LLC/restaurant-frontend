import {
  useState,
} from "react";

import {
  Pencil,
  Plus,
  Wallet,
} from "lucide-react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  Input,
  PageHeader,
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
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section,
} from "../menu/menu-ui";

import {
  useBudgets,
  useSaveBudget,
  useSpendReport,
  type Budget,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  budgetProblems,
  CHANNELS,
  monthOf,
  monthRange,
  usedPercent,
} from "./marketing-logic";

import {
  EmptyLine,
  TableScroll,
} from "./marketing-ui";

function BudgetSheet({
  budget,
  month,
  onClose,
}: {
  budget: Budget | null;
  month: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const save = useSaveBudget();
  const [values, setValues] = useState({ channel: budget?.channel ?? "all", period_month: budget?.period_month ?? month, limit_amount: budget?.limit_amount ?? "" });
  const [tried, setTried] = useState(false);
  const problems = budgetProblems(values);
  const shown = (key: "period_month" | "limit_amount") => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(budget ? "budgets.editTitle" : "budgets.newTitle")}
      description={t("budgets.sheetHint")}
      submitLabel={t(budget ? "common.save" : "budgets.add")}
      submitDisabled={Boolean(budget) && values.limit_amount === budget?.limit_amount}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.limit_amount) && values.limit_amount !== (budget?.limit_amount ?? "")}
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync(budget ? { id: budget.id, body: { limit_amount: values.limit_amount.trim() } } : { body: { channel: values.channel, period_month: values.period_month, limit_amount: values.limit_amount.trim() } });
          toast.success(t("budgets.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-budget-channel" label={t("budgets.channel")}>
        <Select
          aria-label={t("budgets.channel")}
          dir={i18n.dir()}
          disabled={Boolean(budget)}
          value={values.channel ?? "all"}
          onValueChange={(value) => setValues({ ...values, channel: value as Budget["channel"] & string })}
          options={[{ value: "all", label: t("channels.allOnly") }, ...CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }))]}
        />
      </FormField>
      <FormField id="mkt-budget-month" label={t("budgets.month")} required error={shown("period_month")}>
        <Input id="mkt-budget-month" type="month" dir="ltr" disabled={Boolean(budget)} value={values.period_month} onChange={(event) => setValues({ ...values, period_month: event.target.value })} />
      </FormField>
      <FormField id="mkt-budget-limit" label={t("budgets.limit")} required error={shown("limit_amount")}>
        <Input id="mkt-budget-limit" inputMode="decimal" dir="ltr" value={values.limit_amount} onChange={(event) => setValues({ ...values, limit_amount: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function SpendReport({
  month,
}: {
  month: string;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [range, setRange] = useState(() => monthRange(month));
  const query = useSpendReport(range);
  const rows = query.data?.items ?? [];

  return (
    <Section title={t("budgets.spendTitle")} description={t("budgets.spendHint")}>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id="mkt-spend-from" label={t("common.from")}>
          <Input id="mkt-spend-from" type="date" dir="ltr" value={range.from} onChange={(event) => setRange({ ...range, from: event.target.value })} />
        </FormField>
        <FormField id="mkt-spend-to" label={t("common.to")}>
          <Input id="mkt-spend-to" type="date" dir="ltr" value={range.to} onChange={(event) => setRange({ ...range, to: event.target.value })} />
        </FormField>
      </div>
      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-32 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("budgets.noSpend")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("budgets.month")}</TableHead>
                <TableHead>{t("budgets.channel")}</TableHead>
                <TableHead className="text-end">{t("budgets.messages")}</TableHead>
                <TableHead className="text-end">{t("budgets.spent")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => (
                <TableRow key={`${row.period_month ?? ""}-${row.channel ?? ""}-${index}`}>
                  <TableCell><bdi dir="ltr">{row.period_month ?? "—"}</bdi></TableCell>
                  <TableCell>{!row.channel || row.channel === "all" ? t("channels.allOnly") : t(`channels.${row.channel}`)}</TableCell>
                  <TableCell className="text-end tabular-nums">{typeof row.messages === "number" ? row.messages.toLocaleString(language) : "—"}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.spent ?? row.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {query.data?.total !== null && query.data?.total !== undefined && <p className="text-end type-label text-fg">{t("budgets.total", { amount: format(query.data.total) })}</p>}
    </Section>
  );
}

/*
 * ==========================================
 * BUDGETS — /marketing/budgets (MKT §9)
 * ==========================================
 *
 * A monthly ceiling per channel (or all). A
 * campaign that reaches it stops and waits for
 * "resume".
 */
export function BudgetsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const { format } = useMoney();
  const [month, setMonth] = useState(() => monthOf(new Date()));
  const query = useBudgets(month);
  const rows = query.data ?? [];
  const [sheet, setSheet] = useState<Budget | "new" | null>(null);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("budgets.title")}
        description={t("budgets.description")}
        actions={
          <Button onClick={() => setSheet("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("budgets.add")}
          </Button>
        }
      />
      <div className="max-w-xs">
        <FormField id="mkt-budget-period" label={t("budgets.month")}>
          <Input id="mkt-budget-period" type="month" dir="ltr" value={month} onChange={(event) => event.target.value && setMonth(event.target.value)} />
        </FormField>
      </div>

      {query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : !query.data ? (
        <Skeleton className="h-40 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>
          <Wallet aria-hidden="true" className="mx-auto mb-2 size-6" />
          {t("budgets.empty")}
        </EmptyLine>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((row) => {
            const spent = row.spent_amount ?? row.spent ?? null;
            const percent = usedPercent(spent, row.limit_amount);

            return (
              <li key={row.id} className="space-y-2 rounded-card border border-border bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="type-label text-fg">{!row.channel || row.channel === "all" ? t("channels.allOnly") : t(`channels.${row.channel}`)}</p>
                  <Button size="sm" variant="ghost" aria-label={t("common.edit")} onClick={() => setSheet(row)}>
                    <Pencil aria-hidden="true" className="size-4" />
                  </Button>
                </div>
                <p className="tabular-nums type-body text-fg">{t("budgets.limitLine", { amount: format(row.limit_amount) })}</p>
                {spent !== null && (
                  <>
                    <div className="h-2 overflow-hidden rounded-full bg-surface-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} aria-label={t("budgets.used")}>
                      <div className={`h-full rounded-full ${percent >= 100 ? "bg-danger" : percent >= 80 ? "bg-warning" : "bg-brand-primary"}`} style={{ width: `${percent}%` }} />
                    </div>
                    <p className="type-caption text-fg-secondary">{t("budgets.spentLine", { amount: format(spent), percent })}</p>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      <SpendReport key={month} month={month} />

      {sheet && <BudgetSheet budget={sheet === "new" ? null : sheet} month={month} onClose={() => setSheet(null)} />}
    </section>
  );
}
