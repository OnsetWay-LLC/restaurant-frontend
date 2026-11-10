import {
  useState,
} from "react";

import {
  Building2,
  Plus,
  ShieldCheck,
  Store,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  StatusBadge,
} from "@onsetway/ui";

import {
  ADV,
  formatAdvanceAmount,
} from "@onsetway/self-service";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  branchesWithoutPolicy,
} from "./advance-admin-logic";

import {
  useAdvancePolicies,
} from "./advance-admin.queries";

import type {
  AdvancePolicy,
} from "./advance-admin.types";

import {
  PolicyFormSheet,
} from "./components/PolicyFormSheet";

type Editing =
  | { policy: AdvancePolicy }
  | { policy: null; scope: "default" | "branch" };

/*
 * The limits of one policy, in words; empty
 * limits are left out.
 */
function PolicyRules({
  policy,
}: {
  policy: AdvancePolicy;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const percent = (value: number) =>
    new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);

  const rules: string[] = [];

  if (policy.maxAmountType === "fixed" && policy.maxAmountValue !== null) {
    rules.push(t("policy.rules.maxFixed", { amount: formatAdvanceAmount(policy.maxAmountValue, locale) }));
  }

  if (policy.maxAmountType === "percent_of_salary" && policy.maxAmountValue !== null) {
    rules.push(t("policy.rules.maxPercent", { percent: percent(policy.maxAmountValue) }));
  }

  if (policy.minServiceMonths) rules.push(t("policy.rules.minService", { count: policy.minServiceMonths }));
  if (policy.maxConcurrent) rules.push(t("policy.rules.maxConcurrent", { count: policy.maxConcurrent }));
  if (policy.maxInstallments) rules.push(t("policy.rules.maxInstallments", { count: policy.maxInstallments }));

  if (policy.maxPercentOfSalary !== null) {
    rules.push(t(policy.percentageBase === "net" ? "policy.rules.maxInstallmentPercentNet" : "policy.rules.maxInstallmentPercentGross",{ percent: percent(policy.maxPercentOfSalary) }));
  }

  if (policy.minNetSalary !== null) rules.push(t("policy.rules.minNet", { amount: formatAdvanceAmount(policy.minNetSalary, locale) }));

  rules.push(t("policy.rules.maxDeferrals", { count: policy.maxDeferrals }));

  return (
    <ul className="flex flex-wrap gap-1.5">
      {rules.map((rule) => (
        <li
          key={rule}
          className="rounded-full bg-surface-muted px-2.5 py-1 type-caption text-fg-secondary"
        >
          {rule}
        </li>
      ))}
    </ul>
  );
}

/*
 * ==========================================
 * ADVANCE POLICY — /hr/advance-policy
 * ==========================================
 *
 * GET /employee-advances/policies
 * (hr.advance.view): the restaurant's default
 * policy and each branch's own one (it wins
 * there; switched off = no checks in that
 * branch). No policy at all = no checks.
 *
 * With hr.advance_policy.configure: add the
 * default, add a branch policy, edit any.
 */
export function AdvancePolicyPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const canConfigure =
    useCan(ADV.policyConfigure);

  const {
    branches,
  } =
    useBranchContext();

  const query =
    useAdvancePolicies();

  const [
    editing,
    setEditing,
  ] =
    useState<Editing | null>(null);

  const rows =
    query.data ?? [];

  const hasDefault =
    rows.some((policy) => policy.branchId === null);

  const freeBranches =
    branchesWithoutPolicy(branches, rows);

  const branchName = (policy: AdvancePolicy) =>
    branches.find((branch) => branch.id === policy.branchId)?.name ?? policy.branchName ?? t("policy.otherBranch");

  return (
    <>
      <ListPageTemplate
        title={t("policy.title")}
        description={t("policy.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canConfigure && (!hasDefault || freeBranches.length > 0) ? (
            <div className="flex flex-wrap gap-2">
              {!hasDefault && (
                <Button onClick={() => setEditing({ policy: null, scope: "default" })}>
                  <Plus
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("policy.addDefault")}
                </Button>
              )}
              {freeBranches.length > 0 && (
                <Button
                  variant={hasDefault ? "primary" : "outline"}
                  onClick={() => setEditing({ policy: null, scope: "branch" })}
                >
                  <Building2
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("policy.addBranch")}
                </Button>
              )}
            </div>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <ShieldCheck
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("policy.empty"),
          description: t("policy.emptyHint"),
        }}
      >
        <ul className="grid gap-3 p-3 lg:grid-cols-2">
          {rows.map((policy) => (
            <li
              key={policy.id}
              className={`space-y-3 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none ${policy.active ? "" : "opacity-75"}`}
            >
              <div className="flex items-start gap-3">
                <span
                  aria-hidden="true"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-primary [&>svg]:size-5"
                >
                  {policy.branchId === null ? <Store /> : <Building2 />}
                </span>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="font-semibold text-fg">
                    {policy.branchId === null ? t("policy.default") : <bdi>{branchName(policy)}</bdi>}
                  </p>
                  <p className="type-caption text-fg-muted">
                    {t(policy.branchId === null ? "policy.defaultHint" : "policy.branchHint")}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  {!policy.active && <StatusBadge status="inactive">{t("policy.inactive")}</StatusBadge>}
                  <StatusBadge status={policy.enforcement === "block" ? "error" : "warning"}>
                    {t(`policy.enforcement.${policy.enforcement}`)}
                  </StatusBadge>
                </div>
              </div>

              {policy.active ? (
                <PolicyRules policy={policy} />
              ) : (
                <p className="type-body-sm text-fg-secondary">{t("policy.inactiveHint")}</p>
              )}

              {canConfigure && (
                <div className="flex justify-end border-t border-border pt-3">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing({ policy })}
                  >
                    {t("policy.edit")}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </ListPageTemplate>

      {editing && (
        <PolicyFormSheet
          policy={editing.policy}
          branchOptions={editing.policy === null && editing.scope === "branch" ? freeBranches.map((branch) => ({ id: branch.id, name: branch.name })) : []}
          onOpenChange={(open) => {
            if (!open) setEditing(null);
          }}
        />
      )}
    </>
  );
}
