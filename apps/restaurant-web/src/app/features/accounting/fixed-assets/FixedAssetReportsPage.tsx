import {
  useState,
} from "react";

import {
  Download,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  Input,
  PageHeader,
  SectionCard,
  SegmentedControl,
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
  todayDay,
} from "../../../lib/calendar-day";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  Amount,
} from "../components/accounting-ui";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  addMonths,
  isDay,
  monthOf,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  BranchSelect,
} from "../n7-ui";

import {
  useBranchName,
  useMonthLabel,
} from "../n7-hooks";

import {
  exportRegister,
  useAssetCategories,
  useAssetForecast,
  useAssetRegister,
} from "./fixed-assets.api";

import {
  forecastByMonth,
  forecastRangeProblem,
} from "./fixed-assets.logic";

function RegisterReport() {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useN7ErrorToast();
  const branchName = useBranchName();
  const { bookId } = useBookParam();
  const categories = useAssetCategories(bookId, Boolean(bookId));
  const [asOf, setAsOf] = useState(() => todayDay());
  const [branch, setBranch] = useState("");
  const [category, setCategory] = useState("");
  const [busy, setBusy] = useState(false);
  const params = { as_of: isDay(asOf) ? asOf : undefined, branch_id: branch || undefined, category_id: category || undefined };
  const query = useAssetRegister(params, isDay(asOf));
  const rows = query.data?.items ?? [];
  const totals = query.data?.totals;

  return (
    <SectionCard
      title={t("fixedAssets.reports.register")}
      actions={
        <Button
          variant="outline"
          disabled={busy || !isDay(asOf)}
          onClick={async () => {
            setBusy(true);

            try {
              await exportRegister(params);
              toast.success(t("n7.exported"));
            } catch (failure) {
              showError(failure);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          {t("n7.exportCsv")}
        </Button>
      }
    >
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <FormField id="reg-asof" label={t("fixedAssets.reports.asOf")} className="gap-1 sm:w-44">
          <Input id="reg-asof" type="date" dir="ltr" value={asOf} onChange={(event) => setAsOf(event.target.value)} />
        </FormField>
        <FormField id="reg-branch" label={t("n7.branch")} className="gap-1 sm:w-64">
          <BranchSelect value={branch} onChange={setBranch} allLabel={t("n7.allBranches")} />
        </FormField>
        <FormField id="reg-cat" label={t("fixedAssets.category")} className="gap-1 sm:w-64">
          <Select aria-label={t("fixedAssets.category")} dir={i18n.dir()} value={category || "all"} onValueChange={(next) => setCategory(next === "all" ? "" : next)} options={[{ value: "all", label: t("fixedAssets.allCategories") }, ...(categories.data ?? []).map((row) => ({ value: row.id, label: language.startsWith("ar") ? row.name_ar : row.name_en || row.name_ar }))]} />
        </FormField>
      </div>
      {query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <AccountingLoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState title={t("fixedAssets.reports.registerEmpty")} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fixedAssets.asset")}</TableHead>
                <TableHead>{t("n7.branch")}</TableHead>
                <TableHead>{t("fixedAssets.cost")}</TableHead>
                <TableHead>{t("fixedAssets.accumulated")}</TableHead>
                <TableHead>{t("fixedAssets.bookValue")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row, index) => {
                const id = row.asset_id ?? row.id;

                return (
                  <TableRow key={id ?? index}>
                    <TableCell>
                      {id ? <Link to={`/accounting/fixed-assets/${id}`} className="font-semibold text-fg underline-offset-4 hover:underline"><bdi>{row.name}</bdi></Link> : <bdi>{row.name}</bdi>}
                      {row.category_name && <p className="type-caption text-fg-secondary"><bdi>{row.category_name}</bdi></p>}
                    </TableCell>
                    <TableCell><bdi>{branchName(row.branch_id)}</bdi></TableCell>
                    <TableCell><Amount value={row.cost} /></TableCell>
                    <TableCell><Amount value={row.accumulated} /></TableCell>
                    <TableCell><Amount value={row.book_value} /></TableCell>
                  </TableRow>
                );
              })}
              {totals && (
                <TableRow>
                  <TableCell className="font-semibold">{t("n7.total")}</TableCell>
                  <TableCell />
                  <TableCell><Amount value={totals.cost ?? null} strong /></TableCell>
                  <TableCell><Amount value={totals.accumulated ?? null} strong /></TableCell>
                  <TableCell><Amount value={totals.book_value ?? null} strong /></TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      )}
    </SectionCard>
  );
}

function ForecastReport() {
  const { t } = useTranslation("restaurant/accounting");
  const branchName = useBranchName();
  const monthLabel = useMonthLabel();
  const [from, setFrom] = useState(() => monthOf(todayDay()));
  const [to, setTo] = useState(() => addMonths(monthOf(todayDay()), 11));
  const [branch, setBranch] = useState("");
  const problem = forecastRangeProblem(from, to);
  const query = useAssetForecast({ from_month: from, to_month: to, branch_id: branch || undefined }, !problem);
  const months = forecastByMonth(query.data ?? []);
  const branches = [...new Set((query.data ?? []).map((row) => row.branch_id ?? ""))];

  return (
    <SectionCard title={t("fixedAssets.reports.forecast")}>
      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end">
        <FormField id="fc-from" label={t("n7.fromMonth")} error={problem ? t(problem) : undefined} className="gap-1 sm:w-44">
          <Input id="fc-from" type="month" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="fc-to" label={t("n7.toMonth")} className="gap-1 sm:w-44">
          <Input id="fc-to" type="month" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
        </FormField>
        <FormField id="fc-branch" label={t("n7.branch")} className="gap-1 sm:w-64">
          <BranchSelect value={branch} onChange={setBranch} allLabel={t("n7.allBranches")} />
        </FormField>
      </div>
      {problem ? null : query.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : query.isError ? (
        <AccountingLoadError error={query.error} onRetry={() => void query.refetch()} />
      ) : months.length === 0 ? (
        <EmptyState title={t("fixedAssets.reports.forecastEmpty")} />
      ) : (
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("fixedAssets.month")}</TableHead>
                {!branch && branches.length > 1 && branches.map((id) => <TableHead key={id}><bdi>{branchName(id)}</bdi></TableHead>)}
                <TableHead>{t("n7.total")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {months.map((row) => (
                <TableRow key={row.month}>
                  <TableCell>{monthLabel(row.month)}</TableCell>
                  {!branch && branches.length > 1 && branches.map((id) => <TableCell key={id}><Amount value={row.branches[id] ?? "0"} /></TableCell>)}
                  <TableCell><Amount value={row.total} strong /></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </SectionCard>
  );
}

/*
 * ==========================================
 * FIXED ASSET REPORTS — /accounting/fixed-assets/reports
 * ==========================================
 *
 * N7 §2: the register on a day (cost,
 * accumulated, book value, totals; CSV) and
 * the planned depreciation per month and
 * branch.
 */
export function FixedAssetReportsPage() {
  const { t } = useTranslation("restaurant/accounting");
  const [tab, setTab] = useState("register");

  return (
    <div className="space-y-6">
      <PageHeader title={t("fixedAssets.reports.title")} description={t("fixedAssets.reports.description")} actions={<Link to="/accounting/fixed-assets" className="type-body-sm font-medium text-primary underline-offset-4 hover:underline">{t("fixedAssets.back")}</Link>} />
      <SegmentedControl aria-label={t("fixedAssets.reports.title")} dir={i18n.dir()} value={tab} onValueChange={setTab} options={[{ value: "register", label: t("fixedAssets.reports.register") }, { value: "forecast", label: t("fixedAssets.reports.forecast") }]} />
      {tab === "register" ? <RegisterReport /> : <ForecastReport />}
    </div>
  );
}
