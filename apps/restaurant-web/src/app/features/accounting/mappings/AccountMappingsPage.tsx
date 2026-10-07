import {
  useState,
} from "react";

import {
  Building2,
  CircleCheck,
  Link2,
  Link2Off,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  ErrorState,
  IconButton,
  PageHeader,
  Skeleton,
  Spinner,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  accountLabel,
} from "../accounting-logic";

import {
  useMappings,
  useLiabilityAccounts,
  usePostableAccounts,
  useRemoveBranchMapping,
  useSaveMapping,
} from "../accounting.queries";

import {
  MAPPING_KEYS,
  type Account,
  type Mapping,
} from "../accounting.types";

import {
  AccountPicker,
} from "../components/accounting-ui";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";


/*
 * Suppliers' accounts live under it (v1.2
 * §4): a parent liability account is fine.
 */
const PAYABLE_KEY = "accounts_payable";

/*
 * ==========================================
 * SYSTEM ACCOUNTS — /accounting/mappings
 * ==========================================
 *
 * GET / PUT / DELETE /accounting/account-
 * mappings (acc.account-mapping.configure,
 * §4). Where automatic entries go:
 *
 *  Inventory           [1103 · Inventory ▾]  ✓
 *    Abdoun branch  →  1105 · Abdoun stock  🗑
 *    + For a branch
 *  Cost of sales       [— not mapped — ▾]   ⚠
 *
 * - picking an account saves it at once
 *   (PUT, for the coming entries only)
 * - a branch can use its own account (PUT
 *   with branch_id); removing it (DELETE)
 *   sends the branch back to the default
 * - only active leaf accounts can be picked
 *   (ACCOUNT_NOT_POSTABLE otherwise) — except
 *   "Accounts payable": any active liability,
 *   parents too (v1.2 §4; suppliers' own
 *   accounts sit under it,
 *   INVALID_PAYABLE_ACCOUNT otherwise)
 * - the English label from the server is
 *   replaced by the key's own text
 */
export function AccountMappingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const mappings =
    useMappings();

  const accounts =
    usePostableAccounts();

  /*
   * accounts_payable may use a parent
   * (liability) account (v1.2 §4).
   */
  const liabilities =
    useLiabilityAccounts();

  const byKey =
    new Map(
      (mappings.data ?? []).map(
        (mapping) => [
          mapping.key,
          mapping,
        ],
      ),
    );

  /*
   * Our known keys first (in contract order),
   * then anything new the server adds.
   */
  const keys = [
    ...MAPPING_KEYS.filter((key) =>
      byKey.has(key),
    ),
    ...[...byKey.keys()].filter(
      (key) =>
        !(MAPPING_KEYS as readonly string[]).includes(key),
    ),
  ];

  const unmapped =
    (mappings.data ?? []).filter(
      (mapping) => !mapping.default,
    ).length;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("mappings.title")}
        description={t(
          "mappings.description",
        )}
        meta={
          mappings.data ? (
            unmapped > 0 ? (
              <Badge variant="warning">
                <Link2Off
                  aria-hidden="true"
                  className="size-3"
                />
                {t("mappings.unmappedCount", {
                  count: unmapped,
                })}
              </Badge>
            ) : (
              <Badge variant="success">
                <CircleCheck
                  aria-hidden="true"
                  className="size-3"
                />
                {t("mappings.allMapped")}
              </Badge>
            )
          ) : undefined
        }
      />

      {mappings.isPending ||
      accounts.isPending ? (
        <div className="space-y-3">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton
              key={key}
              className="h-28 rounded-card"
            />
          ))}
        </div>
      ) : mappings.isError ||
        accounts.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void mappings.refetch();
              void accounts.refetch();
            }}
          />
        </div>
      ) : (
        <ul className="space-y-3">
          {keys.map((key) => (
            <li key={key}>
              <MappingCard
                mapping={byKey.get(key)!}
                accounts={
                  key === PAYABLE_KEY &&
                  liabilities.data
                    ? liabilities.data
                    : accounts.data
                }
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function MappingCard({
  mapping,
  accounts,
}: {
  mapping: Mapping;
  accounts: readonly Account[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    branches,
  } =
    useBranchContext();

  const save =
    useSaveMapping();

  const remove =
    useRemoveBranchMapping();

  const showError =
    useAccountingErrorToast();

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const [
    newBranch,
    setNewBranch,
  ] =
    useState("");

  const [
    newAccount,
    setNewAccount,
  ] =
    useState("");

  const title =
    t(`mappings.keys.${mapping.key}.title`, {
      defaultValue: mapping.label,
    });

  const branchName =
    (id: string) =>
      branches.find(
        (branch) =>
          branch.id === id,
      )?.name ??
      t("mappings.unknownBranch");

  const freeBranches =
    branches.filter(
      (branch) =>
        !mapping.branchOverrides.some(
          (row) =>
            row.branchId ===
            branch.id,
        ),
    );

  const busy =
    save.isPending ||
    remove.isPending;

  const saveDefault =
    (accountId: string) => {
      if (
        !accountId ||
        accountId ===
          mapping.default?.accountId
      ) {
        return;
      }

      save.mutate(
        {
          key: mapping.key,
          accountId,
        },
        {
          onSuccess: (saved) =>
            toast.success(
              t("mappings.saved", {
                key: title,
                account: saved.default
                  ? `${saved.default.code} · ${saved.default.name}`
                  : "",
              }),
            ),
          onError: showError,
        },
      );
    };

  return (
    <article
      className={`
        rounded-card
        border
        bg-surface
        p-4
        shadow-xs
        sm:p-5
        dark:shadow-none
        ${
          mapping.default
            ? "border-border"
            : "border-warning/40"
        }
      `}
    >
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:items-start">
        <div className="min-w-0">
          <h2 className="flex flex-wrap items-center gap-2 type-body font-semibold text-fg">
            {mapping.default ? (
              <Link2
                aria-hidden="true"
                className="size-4 text-success"
              />
            ) : (
              <Link2Off
                aria-hidden="true"
                className="size-4 text-warning"
              />
            )}
            {title}
            {!mapping.default && (
              <Badge variant="warning">
                {t("mappings.notMapped")}
              </Badge>
            )}
            {busy && (
              <Spinner
                size="sm"
                label={t("common.saving")}
              />
            )}
          </h2>
          <p className="mt-1 type-body-sm text-fg-secondary">
            {t(
              `mappings.keys.${mapping.key}.description`,
              {
                defaultValue: "",
              },
            )}
          </p>
        </div>

        <div className="grid gap-1.5">
          <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
            {t("mappings.defaultAccount")}
          </p>
          <AccountPicker
            id={`mapping-${mapping.key}`}
            accounts={accounts}
            value={
              mapping.default
                ?.accountId ?? ""
            }
            onChange={saveDefault}
            disabled={busy}
            placeholder={t(
              "mappings.pickAccount",
            )}
          />
        </div>
      </div>

      {(mapping.branchOverrides.length > 0 ||
        adding) && (
        <div className="mt-4 space-y-2 border-t border-border pt-4">
          <p className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
            {t("mappings.branchOverrides")}
          </p>
          <ul className="divide-y divide-border rounded-input border border-border">
            {mapping.branchOverrides.map(
              (row) => (
                <li
                  key={row.branchId}
                  className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5"
                >
                  <span className="flex min-w-0 items-center gap-2 type-body-sm">
                    <Building2
                      aria-hidden="true"
                      className="size-4 shrink-0 text-fg-muted"
                    />
                    <span className="truncate font-medium text-fg">
                      {branchName(
                        row.branchId,
                      )}
                    </span>
                    <span className="text-fg-muted">
                      →
                    </span>
                    <span className="truncate text-fg">
                      {accountLabel(row)}
                    </span>
                  </span>
                  <IconButton
                    size="sm"
                    variant="ghost"
                    aria-label={t(
                      "mappings.removeOverride",
                      {
                        branch: branchName(
                          row.branchId,
                        ),
                      },
                    )}
                    disabled={busy}
                    icon={<Trash2 aria-hidden="true" />}
                    onClick={() =>
                      remove.mutate(
                        {
                          key: mapping.key,
                          branchId:
                            row.branchId,
                        },
                        {
                          onSuccess: () =>
                            toast.success(
                              t("mappings.overrideRemoved", {
                                branch: branchName(
                                  row.branchId,
                                ),
                              }),
                            ),
                          onError: showError,
                        },
                      )
                    }
                  />
                </li>
              ),
            )}
            {adding && (
              <li className="grid gap-2 px-3 py-3 md:grid-cols-[minmax(0,12rem)_minmax(0,1fr)_auto] md:items-center">
                <Combobox
                  id={`mapping-${mapping.key}-branch`}
                  value={newBranch}
                  onValueChange={
                    setNewBranch
                  }
                  options={freeBranches.map(
                    (branch) => ({
                      value: branch.id,
                      label: branch.name,
                    }),
                  )}
                  placeholder={t(
                    "mappings.pickBranch",
                  )}
                  emptyLabel={t(
                    "common.noMatches",
                  )}
                />
                <AccountPicker
                  id={`mapping-${mapping.key}-account`}
                  accounts={accounts}
                  value={newAccount}
                  onChange={
                    setNewAccount
                  }
                  placeholder={t(
                    "mappings.pickAccount",
                  )}
                />
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setAdding(false);
                      setNewBranch("");
                      setNewAccount("");
                    }}
                  >
                    {t("common.cancel")}
                  </Button>
                  <Button
                    size="sm"
                    disabled={
                      !newBranch ||
                      !newAccount
                    }
                    isLoading={
                      save.isPending
                    }
                    loadingText={t(
                      "common.saving",
                    )}
                    onClick={() =>
                      save.mutate(
                        {
                          key: mapping.key,
                          accountId:
                            newAccount,
                          branchId:
                            newBranch,
                        },
                        {
                          onSuccess: () => {
                            toast.success(
                              t("mappings.overrideSaved", {
                                branch:
                                  branchName(
                                    newBranch,
                                  ),
                              }),
                            );
                            setAdding(false);
                            setNewBranch("");
                            setNewAccount("");
                          },
                          onError: showError,
                        },
                      )
                    }
                  >
                    {t("common.save")}
                  </Button>
                </div>
              </li>
            )}
          </ul>
        </div>
      )}

      {!adding &&
        freeBranches.length > 0 && (
          <Button
            size="sm"
            variant="ghost"
            className="mt-3"
            onClick={() =>
              setAdding(true)
            }
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("mappings.addOverride")}
          </Button>
        )}
    </article>
  );
}
