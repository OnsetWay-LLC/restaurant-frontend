import {
  useState,
} from "react";

import {
  Trash2,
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
  FormField,
  IconButton,
  Input,
  SectionCard,
  Select,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  codeFromName,
} from "../../lib/random-code";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useRecipeName,
  useRecipes,
} from "../recipes/recipes-common";

import {
  pct,
} from "./kit/form-logic";

import {
  FieldInput,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "./kit/kit";

import {
  useBranchName,
  useRun,
} from "./kit/hooks";

import {
  CONFIG,
  PRD,
  prd,
  reasonName,
  useProductionSettings,
  useReasons,
  type Reason,
  type SettingsRow,
  type Tolerance,
} from "./prd-common";

import {
  settingsBody,
  settingsProblems,
  settingsValues,
  type SettingsValues,
} from "./prd-logic";

/*
 * The restaurant row or one branch's row:
 * pick strategy, PIN rule, default tolerance,
 * rework approval threshold. "Inherit" sends
 * null (the restaurant row, then the default).
 */
function SettingsSheet({ row, branchId, onOpenChange }: { row: SettingsRow | null; branchId: string | null; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/production");
  const send = prd.useAreaSend();
  const run = useRun();
  const before = settingsValues(row);
  const [values, setValues] = useState<SettingsValues>(before);
  const [tried, setTried] = useState(false);
  const problems = settingsProblems(values);
  const body = settingsBody(values, before, branchId);
  const set = (patch: Partial<SettingsValues>) => setValues((current) => ({ ...current, ...patch }));
  const inherit = branchId ? t("settings.inheritRestaurant") : t("settings.inheritDefault");

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={branchId ? t("settings.branchTitle") : t("settings.restaurantTitle")}
      description={t("settings.sheetHint")}
      submitLabel={t("kit.save")}
      submitDisabled={!Object.keys(body).length}
      isSubmitting={send.isPending}
      isDirty={Object.keys(body).length > 0}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        if (await run(() => send.mutateAsync({ path: `${CONFIG}/settings`, body }), t("settings.saved"))) onOpenChange();
      }}
    >
      <FormField
        id="prd-strategy"
        label={t("settings.strategy")}
        description={t("settings.strategyHint")}
      >
        <Select
          aria-label={t("settings.strategy")}
          dir={i18n.dir()}
          value={values.strategy}
          onValueChange={(value) => set({ strategy: value as SettingsValues["strategy"] })}
          options={[{ value: "inherit", label: inherit }, { value: "fefo", label: t("settings.strategies.fefo") }, { value: "fifo", label: t("settings.strategies.fifo") }]}
        />
      </FormField>
      <FormField
        id="prd-pin"
        label={t("settings.pin")}
        description={t("settings.pinHint")}
      >
        <Select
          aria-label={t("settings.pin")}
          dir={i18n.dir()}
          value={values.pin}
          onValueChange={(value) => set({ pin: value as SettingsValues["pin"] })}
          options={[{ value: "inherit", label: inherit }, { value: "on", label: t("settings.pinOn") }, { value: "off", label: t("settings.pinOff") }]}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="prd-tolerance"
          label={t("settings.tolerance")}
          description={t("settings.toleranceHint")}
          error={tried && problems.tolerance ? t("kit.problems.number") : undefined}
        >
          <Input
            id="prd-tolerance"
            dir="ltr"
            inputMode="decimal"
            placeholder={inherit}
            value={values.tolerance}
            onChange={(event) => set({ tolerance: event.target.value })}
          />
        </FormField>
        <FormField
          id="prd-threshold"
          label={t("settings.threshold")}
          description={t("settings.thresholdHint")}
          error={tried && problems.threshold ? t("kit.problems.number") : undefined}
        >
          <Input
            id="prd-threshold"
            dir="ltr"
            inputMode="decimal"
            value={values.threshold}
            onChange={(event) => set({ threshold: event.target.value })}
          />
        </FormField>
      </div>
    </FormSheet>
  );
}

function SettingsTab() {
  const { t } = useTranslation("restaurant/production");
  const canManage = useCan(PRD.config);
  const canReset = useCan(PRD.resetLock);
  const query = useProductionSettings();
  const branchName = useBranchName();
  const { branches } = useBranchContext();
  const send = prd.useAreaSend();
  const run = useRun();
  const [editing, setEditing] = useState<{ row: SettingsRow | null; branchId: string | null } | null>(null);
  const [adding, setAdding] = useState(false);
  const [lockUser, setLockUser] = useState({ user: "", label: "" });
  const rows = query.data ?? [];
  const tenant = rows.find((row) => !row.branch_id) ?? null;
  const branchRows = rows.filter((row) => row.branch_id);

  return (
    <div className="space-y-5">
      <QueryBlock
        query={query}
        rows={[tenant ?? ({} as SettingsRow)]}
        empty={t("settings.empty")}
      >
        <RowsTable
          rows={[...(tenant ? [tenant] : []), ...branchRows]}
          rowKey={(row) => row.branch_id ?? "tenant"}
          columns={[
            { key: "scope", label: t("settings.scope"), render: (row) => (row.branch_id ? <bdi>{branchName(row.branch_id)}</bdi> : <span className="font-semibold">{t("settings.restaurant")}</span>) },
            { key: "strategy", label: t("settings.strategy"), render: (row) => <span>{t(`settings.strategies.${row.effective_pick_strategy}`)}{!row.pick_strategy && <span className="ms-1 type-caption text-fg-secondary">{t("settings.inherited")}</span>}</span> },
            { key: "pin", label: t("settings.pin"), render: (row) => <Pill tone={row.effective_require_pick_pin ? "success" : "warning"}>{row.effective_require_pick_pin ? t("settings.pinOn") : t("settings.pinOff")}</Pill> },
            { key: "tolerance", label: t("settings.tolerance"), end: true, render: (row) => <bdi dir="ltr">{pct(row.effective_tolerance_pct)}</bdi> },
            { key: "threshold", label: t("settings.threshold"), end: true, render: (row) => <bdi dir="ltr">{row.rework_approval_threshold ? Number(row.rework_approval_threshold) : "—"}</bdi> },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canManage ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing({ row, branchId: row.branch_id })}
                  >
                    {t("kit.edit")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {canManage && (
        <div className="flex flex-wrap gap-2">
          {!tenant && (
            <Button
              variant="outline"
              onClick={() => setEditing({ row: null, branchId: null })}
            >
              {t("settings.restaurantTitle")}
            </Button>
          )}
          <Button
            variant="outline"
            onClick={() => setAdding(true)}
          >
            {t("settings.addBranch")}
          </Button>
        </div>
      )}

      {canReset && (
        <SectionCard title={t("settings.locksTitle")}>
          <p className="mb-3 type-body-sm text-fg-secondary">{t("settings.locksHint")}</p>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="sm:w-80">
              <FieldInput
                spec={{ key: "user", label: t("settings.lockUser"), kind: "user" }}
                values={{ user: lockUser.user, user__label: lockUser.label }}
                onChange={(patch) => setLockUser({ user: patch.user ?? "", label: patch.user__label ?? "" })}
              />
            </div>
            <Button
              disabled={!lockUser.user || send.isPending}
              onClick={() => {
                void run(() => send.mutateAsync({ path: `${CONFIG}/pin-locks/${lockUser.user}/reset` }), t("pick.unlocked")).then((ok) => ok && setLockUser({ user: "", label: "" }));
              }}
            >
              {t("pick.unlock")}
            </Button>
          </div>
        </SectionCard>
      )}

      {editing && (
        <SettingsSheet
          row={editing.row}
          branchId={editing.branchId}
          onOpenChange={() => setEditing(null)}
        />
      )}
      {adding && (
        <SpecSheet
          title={t("settings.addBranch")}
          submitLabel={t("kit.next")}
          specs={[{ key: "branch_id", label: t("kit.branch"), kind: "select", required: true, options: branches.filter((row) => !branchRows.some((item) => item.branch_id === row.id)).map((row) => ({ value: row.id, label: row.name })) }]}
          onSubmit={async (values) => {
            setEditing({ row: null, branchId: values.branch_id });
          }}
          onOpenChange={() => setAdding(false)}
        />
      )}
    </div>
  );
}

function ReasonsTab() {
  const { t } = useTranslation("restaurant/production");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(PRD.config);
  const query = useReasons(true);
  const send = prd.useAreaSend();
  const [editing, setEditing] = useState<Reason | "new" | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canManage && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("reasons.add")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("reasons.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "name", label: t("reasons.name"), render: (row) => <bdi className="font-semibold text-fg">{reasonName(row, language)}</bdi> },
            { key: "batch", label: t("reasons.requiresBatch"), render: (row) => (row.requires_batch ? t("kit.yes") : t("kit.no")) },
            { key: "active", label: t("kit.status"), render: (row) => <Pill tone={row.is_active === false ? "neutral" : "success"}>{row.is_active === false ? t("kit.inactive") : t("kit.active")}</Pill> },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canManage ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(row)}
                  >
                    {t("kit.edit")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {editing && (
        <SpecSheet
          title={editing === "new" ? t("reasons.add") : t("reasons.edit")}
          initial={editing === "new" ? { is_active: "true" } : { name_ar: editing.name_ar ?? "", name_en: editing.name_en ?? editing.name ?? "", is_active: editing.is_active === false ? "false" : "true" }}
          specs={[
            { key: "name_ar", label: t("reasons.nameAr"), kind: "text", required: true, maxLength: 150 },
            { key: "name_en", label: t("reasons.nameEn"), kind: "text", maxLength: 150 },
            { key: "is_active", label: t("kit.active"), kind: "switch" },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${CONFIG}/reasons`,
              body: {
                code: editing === "new" ? codeFromName(values.name_en || values.name_ar, { prefix: "REASON" }) : editing.code,
                name_ar: values.name_ar.trim(),
                ...(values.name_en?.trim() ? { name_en: values.name_en.trim() } : {}),
                is_active: values.is_active === "true",
              },
            })
          }
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function TolerancesTab() {
  const { t } = useTranslation("restaurant/production");
  const canManage = useCan(PRD.config);
  const nameOf = useRecipeName();
  const branchName = useBranchName();
  const { branches } = useBranchContext();
  const recipes = useRecipes({ status: "active" });
  const query = prd.useAreaList<Tolerance>(["tolerances"], `${CONFIG}/tolerances`);
  const send = prd.useAreaSend();
  const run = useRun();
  const [adding, setAdding] = useState(false);
  const rows = query.data ?? [];
  const scopeLabel = (row: Tolerance) => {
    if (row.scope_type === "recipe") return row.scope_name ?? nameOf((recipes.data ?? []).find((recipe) => recipe.id === row.scope_ref) ?? { name: "" });
    if (row.scope_type === "branch") return row.scope_name ?? branchName(row.scope_ref);
    if (row.scope_type === "category") return t(`tolerances.categories.${row.category_key ?? "prep"}`, { defaultValue: row.category_key ?? "" });

    return t("settings.restaurant");
  };

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("tolerances.hint")}</p>
      {canManage && (
        <Button
          size="sm"
          onClick={() => setAdding(true)}
        >
          {t("tolerances.add")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("tolerances.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "type", label: t("tolerances.scopeType"), render: (row) => t(`tolerances.scopes.${row.scope_type}`) },
            { key: "scope", label: t("settings.scope"), render: (row) => <bdi>{scopeLabel(row)}</bdi> },
            { key: "pct", label: t("settings.tolerance"), end: true, render: (row) => <bdi dir="ltr">{pct(row.tolerance_pct)}</bdi> },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canManage ? (
                  <IconButton
                    aria-label={t("kit.delete")}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => void run(() => send.mutateAsync({ method: "delete", path: `${CONFIG}/tolerances/${row.id}` }))}
                  />
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {adding && (
        <SpecSheet
          title={t("tolerances.add")}
          initial={{ scope_type: "recipe" }}
          specs={[
            { key: "scope_type", label: t("tolerances.scopeType"), kind: "select", required: true, options: (["recipe", "category", "branch", "tenant"] as const).map((value) => ({ value, label: t(`tolerances.scopes.${value}`) })) },
            { key: "recipe_ref", label: t("orders.recipe"), kind: "select", required: true, when: (values) => values.scope_type === "recipe", options: (recipes.data ?? []).map((row) => ({ value: row.id, label: nameOf(row) })) },
            { key: "branch_ref", label: t("kit.branch"), kind: "select", required: true, when: (values) => values.scope_type === "branch", options: branches.map((row) => ({ value: row.id, label: row.name })) },
            { key: "category_key", label: t("tolerances.category"), kind: "select", required: true, when: (values) => values.scope_type === "category", options: (["prep", "menu"] as const).map((value) => ({ value, label: t(`tolerances.categories.${value}`) })) },
            { key: "tolerance_pct", label: t("settings.tolerance"), kind: "number", required: true, min: 0, hint: t("tolerances.pctHint") },
          ]}
          onSubmit={(values) =>
            send.mutateAsync({
              path: `${CONFIG}/tolerances`,
              body: {
                scope_type: values.scope_type,
                ...(values.scope_type === "recipe" ? { scope_ref: values.recipe_ref } : {}),
                ...(values.scope_type === "branch" ? { scope_ref: values.branch_ref } : {}),
                ...(values.scope_type === "category" ? { category_key: values.category_key } : {}),
                tolerance_pct: Number(values.tolerance_pct.replace(",", ".")),
              },
            })
          }
          onOpenChange={() => setAdding(false)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * PRODUCTION SETTINGS — /production/settings
 * K2 config + Q2 §5 (pick strategy, PIN rule,
 * default tolerance) + Q2 §6 (PIN locks)
 * ==========================================
 */
export function ProductionSettingsPage() {
  const { t } = useTranslation("restaurant/production");

  return (
    <TabbedPage
      title={t("settings.title")}
      description={t("settings.description")}
      label={t("settings.title")}
      tabs={[
        { value: "general", label: t("settings.general"), content: <SettingsTab /> },
        { value: "reasons", label: t("reasons.title"), content: <ReasonsTab /> },
        { value: "tolerances", label: t("tolerances.title"), content: <TolerancesTab /> },
      ]}
    />
  );
}
