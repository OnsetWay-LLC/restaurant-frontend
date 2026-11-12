import {
  useMemo,
  useState,
} from "react";

import {
  Check,
  Download,
  Grid3x3,
  X,
} from "lucide-react";

import {
  roleLabel,
} from "../roles/role-logic";

import {
  describePermission,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  filterMatrix,
  matrixModules,
  roleTotals,
} from "./governance-logic";

import {
  downloadRoleMatrix,
  useRoleMatrix,
} from "./governance.queries";

/*
 * ==========================================
 * ROLE × PERMISSION — /security/role-matrix
 * ==========================================
 *
 * W5 §3.3: every role against every permission
 * it is given directly (inherited ones are not
 * expanded), for a review; download as CSV or
 * Excel.
 */
const ALL = "__all__";

export function RoleMatrixPage() {
  const { t } = useTranslation("restaurant/security");
  const { t: tp } = useTranslation("restaurant/permissions");
  // the matrix names a module "acc.cost_center"; the labels are by prefix ("ACC")
  const moduleName = (value: string) => {
    const prefix = value.split(".")[0]?.toUpperCase() ?? value;

    return tp(`modules.${value}`, { defaultValue: tp(`modules.${prefix}`, { defaultValue: value }) });
  };
  const list = useListUrlState(["module"]);
  const query = useRoleMatrix();
  const showError = useErrorToast();
  const [busy, setBusy] = useState<"csv" | "xlsx" | null>(null);
  const matrix = useMemo(() => query.data ?? { roles: [], rows: [] }, [query.data]);
  const rows = useMemo(() => filterMatrix(matrix, list.filters.module, list.search), [matrix, list.filters.module, list.search]);
  const modules = useMemo(() => matrixModules(matrix), [matrix]);
  const totals = useMemo(() => roleTotals(matrix), [matrix]);

  const download = (format: "csv" | "xlsx") => {
    setBusy(format);
    downloadRoleMatrix(format)
      .then(() => toast.success(t("matrix.downloaded")))
      .catch(showError)
      .finally(() => setBusy(null));
  };

  return (
    <ListPageTemplate
      title={t("matrix.title")}
      description={t("matrix.description")}
      total={rows.length}
      primaryAction={
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" isLoading={busy === "csv"} disabled={busy !== null} onClick={() => download("csv")}>
            <Download aria-hidden="true" className="size-4" />
            {t("matrix.csv")}
          </Button>
          <Button variant="outline" isLoading={busy === "xlsx"} disabled={busy !== null} onClick={() => download("xlsx")}>
            <Download aria-hidden="true" className="size-4" />
            {t("matrix.xlsx")}
          </Button>
        </div>
      }
      search={{ value: list.search, onChange: list.setSearch, placeholder: t("matrix.search") }}
      filters={
        <div className="grid gap-3 sm:max-w-xs">
          <FormField id="matrix-module" label={t("matrix.module")} className="gap-1">
            <Select
              aria-label={t("matrix.module")}
              dir={i18n.dir()}
              value={list.filters.module ?? ALL}
              onValueChange={(value) => list.setFilter("module", value === ALL ? null : value)}
              options={[{ value: ALL, label: t("matrix.allModules") }, ...modules.map((value) => ({ value, label: moduleName(value) }))]}
            />
          </FormField>
        </div>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={Boolean(list.search || list.filters.module)}
      onClearFilters={list.clearAll}
      isEmpty={rows.length === 0 || matrix.roles.length === 0}
      empty={{ icon: <Grid3x3 aria-hidden="true" className="size-6" />, title: t("matrix.empty") }}
    >
      <p className="px-4 pt-3 type-caption text-fg-secondary">{t("matrix.directOnly")}</p>
      <div className="max-h-[70vh] overflow-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="sticky start-0 z-10 min-w-56 bg-surface">{t("matrix.permission")}</TableHead>
              {matrix.roles.map((role) => (
                <TableHead key={role.code} className="min-w-28 text-center">
                  <bdi className="block">{roleLabel({ code: role.code, name: role.name })}</bdi>
                  <span className="block type-caption font-normal text-fg-muted">{t("matrix.allowedCount", { count: totals[role.code]?.allow ?? 0 })}</span>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.permission}>
                <TableCell className="sticky start-0 z-10 bg-surface">
                  <span className="block font-medium text-fg">{describePermission(row.permission)}</span>
                  <span className="block type-caption text-fg-muted">{moduleName(row.module)}</span>
                </TableCell>
                {matrix.roles.map((role) => {
                  const grant = row.grants[role.code];

                  return (
                    <TableCell key={role.code} className="text-center">
                      {grant === "allow" ? (
                        <Check aria-label={t("matrix.allow")} className="mx-auto size-4 text-success" />
                      ) : grant === "deny" ? (
                        <X aria-label={t("matrix.deny")} className="mx-auto size-4 text-danger" />
                      ) : (
                        <span className="sr-only">{t("matrix.none")}</span>
                      )}
                    </TableCell>
                  );
                })}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
