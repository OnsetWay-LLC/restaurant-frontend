import {
  useState,
} from "react";

import {
  Save,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  Input,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  usePutProviderBranches,
} from "../providers.queries";

import type {
  Provider,
} from "../providers.types";

/*
 * ==========================================
 * THE COMPANY'S BRANCHES (DLV §4)
 * ==========================================
 *
 * Which branches sell on it, each with its
 * store number on the platform and whether
 * it's on. Saved as a whole (the list is
 * replaced).
 */
type Row = { linked: boolean; storeId: string; isActive: boolean };

export function BranchesTab({
  provider,
  canManage,
}: {
  provider: Provider;
  canManage: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const {
    branches,
  } =
    useBranchContext();

  const put =
    usePutProviderBranches(provider.id);

  const errorToast =
    useErrorToast();

  const initial =
    () =>
      Object.fromEntries(
        branches.map((branch) => {
          const link = provider.branches.find((entry) => entry.branchId === branch.id);

          return [branch.id, { linked: Boolean(link), storeId: link?.storeId ?? "", isActive: link?.isActive ?? true } satisfies Row];
        }),
      ) as Record<string, Row>;

  const [
    rows,
    setRows,
  ] =
    useState<Record<string, Row>>(initial);

  const set =
    (id: string, patch: Partial<Row>) => setRows((current) => ({ ...current, [id]: { ...current[id]!, ...patch } }));

  const dirty =
    JSON.stringify(rows) !== JSON.stringify(initial());

  return (
    <div className="space-y-3">
      <p className="type-caption text-fg-muted">{t("providers.branchesHint")}</p>
      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {branches.map((branch) => {
          const row = rows[branch.id] ?? { linked: false, storeId: "", isActive: true };

          return (
            <li
              key={branch.id}
              className="flex flex-col gap-3 p-3 sm:flex-row sm:items-center"
            >
              <label className="flex min-w-0 flex-1 items-center gap-2">
                <Checkbox
                  checked={row.linked}
                  disabled={!canManage}
                  onCheckedChange={(checked) => set(branch.id, { linked: checked === true })}
                />
                <span className="font-medium text-fg">{branch.name}</span>
                <span className="type-caption text-fg-muted">{branch.currencyCode}</span>
              </label>
              {row.linked && (
                <div className="flex items-center gap-3">
                  <Input
                    aria-label={t("providers.storeIdFor", { branch: branch.name })}
                    dir="ltr"
                    className="w-40 font-mono"
                    placeholder={t("providers.storeId")}
                    disabled={!canManage}
                    value={row.storeId}
                    onChange={(event) => set(branch.id, { storeId: event.target.value })}
                  />
                  <label className="flex items-center gap-2 type-caption text-fg-secondary">
                    <Switch
                      checked={row.isActive}
                      disabled={!canManage}
                      onCheckedChange={(checked) => set(branch.id, { isActive: checked })}
                    />
                    {row.isActive ? t("providers.branchOn") : t("providers.branchOff")}
                  </label>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {canManage && (
        <div className="flex justify-end gap-2">
          {dirty && (
            <Button
              variant="ghost"
              onClick={() => setRows(initial())}
            >
              {t("common.discard")}
            </Button>
          )}
          <Button
            disabled={!dirty || put.isPending}
            onClick={() => {
              put
                .mutateAsync(
                  Object.entries(rows)
                    .filter(([, row]) => row.linked)
                    .map(([branchId, row]) => ({ branch_id: branchId, external_store_id: row.storeId.trim() || null, is_active: row.isActive })),
                )
                .then(() => toast.success(t("providers.branchesSaved")))
                .catch(errorToast);
            }}
          >
            <Save
              aria-hidden="true"
              className="size-4"
            />
            {put.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}
