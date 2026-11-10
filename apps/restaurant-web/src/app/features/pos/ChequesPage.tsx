import {
  useState,
} from "react";

import {
  QueryErrorState,
  formatDay,
} from "@onsetway/app-kit";

import {
  Link,
  useSearchParams,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  EmptyState,
  Input,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  Banknote,
} from "lucide-react";

import {
  useMoney,
} from "../../lib/money";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  useBouncedCheques,
  useCheques,
  useChequeReport,
  useDueCheques,
} from "./pos-common";

import {
  CHEQUE_STATUSES,
  CHEQUE_TONE,
  chequeStatusKey,
  reportRows,
  wholeProblem,
} from "./pos-logic";

import type {
  Cheque,
  ChequeGroup,
} from "./pos-types";

import {
  BranchSelect,
  DayInput,
} from "./pos-ui";

function ChequeTable({
  rows,
  isPending,
  isError,
  error,
  onRetry,
  extra,
}: {
  rows: Cheque[];
  isPending: boolean;
  isError: boolean;
  error: unknown;
  onRetry: () => void;
  extra?: "bucket" | "debt";
}) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();

  if (isPending) return <Skeleton className="h-48 w-full" />;
  if (isError) return <QueryErrorState error={error} onRetry={onRetry} />;
  if (rows.length === 0) return <div className="rounded-card border border-border bg-surface py-8"><EmptyState icon={<Banknote aria-hidden="true" className="size-6" />} title={t("cheques.empty")} /></div>;

  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("cheques.number")}</TableHead>
            <TableHead>{t("cheques.bank")}</TableHead>
            <TableHead>{t("cheques.drawer")}</TableHead>
            <TableHead>{t("cheques.dueDate")}</TableHead>
            <TableHead>{t("invoices.amount")}</TableHead>
            <TableHead>{t("common.status")}</TableHead>
            {extra && <TableHead>{t(extra === "bucket" ? "cheques.when" : "cheques.debt")}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell>
                <Link to={`/pos/cheques/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                  <bdi dir="ltr">{row.cheque_no}</bdi>
                </Link>
              </TableCell>
              <TableCell><bdi>{row.bank_name}</bdi></TableCell>
              <TableCell><bdi>{row.customer_name || row.drawer_name || "—"}</bdi></TableCell>
              <TableCell>{formatDay(row.due_date, language)}</TableCell>
              <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
              <TableCell><Badge variant={CHEQUE_TONE[row.status] ?? "neutral"}>{t(`cheques.statuses.${chequeStatusKey(row.status)}`)}</Badge></TableCell>
              {extra === "bucket" && <TableCell>{row.bucket ? <Badge variant={row.bucket === "overdue" ? "danger" : "warning"}>{t(`cheques.buckets.${row.bucket}`)}</Badge> : "—"}</TableCell>}
              {extra === "debt" && <TableCell>{row.debt_status ? t(`cheques.debts.${row.debt_status}`, { defaultValue: "—" }) : "—"}</TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function AllTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const [status, setStatus] = useState("all");
  const query = useCheques({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, limit: 200 });

  return (
    <div className="space-y-3">
      <div className="w-full sm:max-w-xs">
        <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("common.all") }, ...CHEQUE_STATUSES.map((value) => ({ value, label: t(`cheques.statuses.${value}`) }))]} />
      </div>
      <ChequeTable rows={query.data ?? []} isPending={query.isPending} isError={query.isError} error={query.error} onRetry={() => void query.refetch()} />
    </div>
  );
}

function DueTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const [days, setDays] = useState("7");
  const [overdue, setOverdue] = useState(false);
  const valid = !wholeProblem(days, 0, 365);
  const query = useDueCheques({ branch_id: branchId || undefined, days: valid ? Number(days) : 7, overdue }, true);

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 type-body-sm text-fg">
          {t("cheques.withinDays")}
          <Input className="w-20" inputMode="numeric" dir="ltr" aria-label={t("cheques.withinDays")} value={days} onChange={(event) => setDays(event.target.value.replace(/\D/g, "").slice(0, 3))} />
        </label>
        <label className="flex items-center gap-2 type-body-sm text-fg">
          <Switch checked={overdue} onCheckedChange={setOverdue} />
          {t("cheques.overdueOnly")}
        </label>
      </div>
      <ChequeTable rows={query.data ?? []} isPending={query.isPending} isError={query.isError} error={query.error} onRetry={() => void query.refetch()} extra="bucket" />
    </div>
  );
}

function BouncedTab({ branchId }: { branchId: string }) {
  const query = useBouncedCheques(branchId || undefined);

  return <ChequeTable rows={query.data ?? []} isPending={query.isPending} isError={query.isError} error={query.error} onRetry={() => void query.refetch()} extra="debt" />;
}

function ReportsTab({ branchId }: { branchId: string }) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const [group, setGroup] = useState<ChequeGroup>("status");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const query = useChequeReport({ group, branch_id: branchId || undefined, from: from || undefined, to: to || undefined });
  const rows = reportRows(query.data);
  const label = (value: string) => {
    if (!value) return "—";
    if (group === "status") return t(`cheques.statuses.${chequeStatusKey(value)}`);

    return group === "due_date" ? formatDay(value, language) : value;
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <div className="w-full sm:max-w-[14rem]">
          <Select aria-label={t("cheques.groupBy")} dir={i18n.dir()} value={group} onValueChange={(value) => setGroup(value as ChequeGroup)} options={(["status", "due_date", "customer", "branch"] as const).map((value) => ({ value, label: t(`cheques.groups.${value}`) }))} />
        </div>
        <DayInput id="cheques-from" label={t("cheques.dueFrom")} value={from} onChange={setFrom} />
        <DayInput id="cheques-to" label={t("cheques.dueTo")} value={to} onChange={setTo} />
      </div>
      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("cheques.empty")}</p>
      ) : (
        <div className="overflow-x-auto rounded-card border border-border bg-surface">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t(`cheques.groups.${group}`)}</TableHead>
                <TableHead>{t("cheques.count")}</TableHead>
                <TableHead>{t("invoices.amount")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.key}>
                  <TableCell><bdi>{label(row.label)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{row.count}</TableCell>
                  <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}

/*
 * ==========================================
 * CHEQUES — /pos/cheques (POS §6.3 + addendum §4)
 * ==========================================
 *
 * All cheques, those coming due, the bounced
 * ones, and totals by status, due date,
 * customer or branch.
 */
export function ChequesPage() {
  const { t } = useTranslation("restaurant/pos");
  const [branchId, setBranchId] = usePageBranch();
  const [params, setParams] = useSearchParams();
  const tab = ["all", "due", "bounced", "reports"].includes(params.get("tab") ?? "") ? (params.get("tab") as string) : "all";

  return (
    <section className="space-y-5">
      <PageHeader title={t("cheques.title")} description={t("cheques.description")} />
      <BranchSelect value={branchId} onChange={setBranchId} />
      <Tabs
        value={tab}
        dir={i18n.dir()}
        onValueChange={(value) => {
          setParams((current) => {
            const next = new URLSearchParams(current);

            next.set("tab", value);

            return next;
          }, { replace: true });
        }}
      >
        <TabsList aria-label={t("cheques.title")}>
          {(["all", "due", "bounced", "reports"] as const).map((value) => (
            <TabsTrigger key={value} value={value}>{t(`cheques.tabs.${value}`)}</TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="all"><AllTab branchId={branchId} /></TabsContent>
        <TabsContent value="due"><DueTab branchId={branchId} /></TabsContent>
        <TabsContent value="bounced"><BouncedTab branchId={branchId} /></TabsContent>
        <TabsContent value="reports"><ReportsTab branchId={branchId} /></TabsContent>
      </Tabs>
    </section>
  );
}
