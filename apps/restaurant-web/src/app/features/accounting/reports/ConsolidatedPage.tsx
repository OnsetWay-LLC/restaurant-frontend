import {
  CheckCircle2,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  FormField,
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
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  Amount,
} from "../components/accounting-ui";

import {
  flattenConsolidated,
  OWNERSHIP_SCOPES,
  parseOwnershipScope,
  useConsolidated,
} from "./statements.api";

import {
  CONTRACT_TYPES,
  type ContractType,
} from "../../organization/branches/branches.types";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

/*
 * ==========================================
 * CONSOLIDATED VIEW — /accounting/consolidated
 * ==========================================
 *
 * GET /accounting/reports/consolidated
 * (acc.coa-consolidated.view, whole
 * restaurant, §12): the mother's tree, one
 * column per book + the total. A branch
 * account adds into the mother account with
 * its code (or the one it's linked to).
 *
 * - 1108 / 2105 (current accounts between
 *   head office and branches): grey, out of
 *   the total (they cancel out)
 * - a branch-only account shows on its own
 * - checks: each branch's 2105 against the
 *   mother's 1108 — a mismatch is a warning
 * - O1 §3: ownership scope (owned = owned +
 *   managed, the default; all; franchise
 *   only) in the URL; each book's contract
 *   type as a badge in its column header.
 *   A franchise's current accounts are a
 *   real balance with the franchisee and
 *   are NOT eliminated (the page says so
 *   when franchises are in).
 */
function isContractType(value: string | null | undefined): value is ContractType {
  return CONTRACT_TYPES.includes(value as ContractType);
}

export function ConsolidatedPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    t: tOrg,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const list =
    useListUrlState(["from", "to", "scope"]);

  const scope =
    parseOwnershipScope(list.filters.scope);

  const query =
    useConsolidated({ from: list.filters.from, to: list.filters.to, ownershipScope: scope });

  const data =
    query.data;

  const rows =
    data ? flattenConsolidated(data.accounts) : [];

  const mismatched =
    (data?.checks ?? []).filter((check) => !check.matched);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("consolidated.title")}
        description={t("consolidated.description")}
      />

      <div className="grid gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:max-w-3xl lg:grid-cols-[1fr_1fr_auto]">
        <FormField
          id="consolidated-from"
          label={t("reports.from")}
          className="gap-1"
        >
          <Input
            id="consolidated-from"
            type="date"
            value={list.filters.from ?? ""}
            onChange={(event) => list.setFilter("from", event.target.value || null)}
          />
        </FormField>
        <FormField
          id="consolidated-to"
          label={t("reports.to")}
          className="gap-1"
        >
          <Input
            id="consolidated-to"
            type="date"
            value={list.filters.to ?? ""}
            onChange={(event) => list.setFilter("to", event.target.value || null)}
          />
        </FormField>
        <FormField
          id="consolidated-scope"
          label={t("consolidated.scope.label")}
          className="gap-1 sm:col-span-2 lg:col-span-1"
        >
          <SegmentedControl
            aria-label={t("consolidated.scope.label")}
            dir={i18n.dir()}
            size="sm"
            value={scope}
            onValueChange={(value) => list.setFilter("scope", value === "owned" ? null : value)}
            options={OWNERSHIP_SCOPES.map((value) => ({ value, label: t(`consolidated.scope.${value}`) }))}
          />
        </FormField>
      </div>

      <p className="type-caption text-fg-secondary">{t(`consolidated.scope.hint.${scope}`)}</p>

      {query.isPending ? (
        <Skeleton className="h-80 rounded-card" />
      ) : query.isError || !data ? (
        <AccountingLoadError
  error={query.error}
  onRetry={() => {
              void query.refetch();
            }}
/>
      ) : (
        <>
          {mismatched.length > 0 ? (
            <InfoBanner
              tone="warning"
              icon={<TriangleAlert />}
              title={t("consolidated.mismatch", { count: mismatched.length })}
              description={mismatched.map((check) => t("consolidated.mismatchLine", { name: check.branch_name, difference: check.difference })).join(" · ")}
            />
          ) : (
            data.checks.length > 0 && (
              <p className="flex items-center gap-2 type-body-sm font-medium text-success">
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4"
                />
                {t("consolidated.matched")}
              </p>
            )
          )}

          <p className="type-caption text-fg-secondary">{t("consolidated.eliminatedHint")}</p>

          {scope !== "owned" && (
            <p className="type-caption text-fg-secondary">{t("consolidated.franchiseNotEliminated")}</p>
          )}

          <div className="overflow-x-auto rounded-card border border-border bg-surface">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("consolidated.account")}</TableHead>
                  {data.entities.map((entity) => (
                    <TableHead
                      key={entity.branch_id}
                      className="text-end"
                    >
                      <div className="flex flex-col items-end gap-1">
                        <span>{entity.is_mother ? t("books.motherName", { name: entity.branch_name }) : entity.branch_name}</span>
                        {isContractType(entity.contract_type) && (
                          <Badge variant={entity.contract_type === "franchise" ? "warning" : "neutral"}>
                            {tOrg(`contractTypes.${entity.contract_type}.label`)}
                          </Badge>
                        )}
                      </div>
                    </TableHead>
                  ))}
                  <TableHead className="text-end">{t("consolidated.total")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow
                    key={row.id}
                    className={row.eliminated ? "text-fg-muted opacity-70" : row.level < 4 ? "bg-surface-muted/40" : ""}
                  >
                    <TableCell>
                      <div
                        className="flex flex-wrap items-center gap-2"
                        style={{ paddingInlineStart: `${(row.level - 1) * 1}rem` }}
                      >
                        <bdi
                          dir="ltr"
                          className={`font-mono type-body-sm ${row.level < 4 ? "font-semibold text-brand-primary" : "text-fg-secondary"}`}
                        >
                          {row.code}
                        </bdi>
                        <span className={`type-body-sm ${row.level < 4 ? "font-semibold" : ""}`}>{row.name}</span>
                        {row.eliminated && <span className="type-caption">{t("consolidated.eliminated")}</span>}
                        {row.branch_only_of && <span className="type-caption text-fg-muted">{t("consolidated.branchOnly")}</span>}
                      </div>
                    </TableCell>
                    {data.entities.map((entity) => (
                      <TableCell
                        key={entity.branch_id}
                        className="text-end"
                      >
                        <Amount
                          value={row.columns[entity.branch_id] ?? "0"}
                          muted={row.eliminated}
                        />
                      </TableCell>
                    ))}
                    <TableCell className="text-end">
                      <Amount
                        value={row.eliminated ? null : row.total}
                        strong={row.level < 4}
                        muted={row.eliminated}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </section>
  );
}
