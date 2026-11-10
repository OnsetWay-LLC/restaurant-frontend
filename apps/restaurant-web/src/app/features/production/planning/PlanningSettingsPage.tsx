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
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  IconButton,
} from "@onsetway/ui";

import {
  useRecipeName,
  useRecipes,
} from "../../recipes/recipes-common";

import {
  formBody,
  formValues,
  qty,
  type FieldSpec,
} from "../kit/form-logic";

import {
  FieldsGrid,
  FilterBranch,
  FilterRow,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "../kit/kit";

import {
  useCurrentBranchId,
  useRun,
} from "../kit/hooks";

import {
  PCONFIG,
  PPL,
  PROPOSALS,
  ppl,
} from "./ppl-common";

/*
 * Edit a settings object in place: only what
 * changed is sent.
 */
function SettingsForm({ path, specs, canEdit, method = "put" }: { path: string; specs: FieldSpec[]; canEdit: boolean; method?: "put" | "patch" }) {
  const { t } = useTranslation("restaurant/production");
  const query = ppl.useAreaQuery<Record<string, unknown>>(["settings-form", path], path);
  const send = ppl.useAreaSend();
  const run = useRun();
  const initial = formValues(specs, query.data);
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const current = values ?? initial;
  const body = formBody(specs, current, initial);

  return (
    <QueryBlock
      query={query}
      rows={query.data ? [query.data] : []}
      empty={t("settings.empty")}
    >
      <div className="space-y-4">
        <FieldsGrid
          specs={canEdit ? specs : specs.map((spec) => ({ ...spec, hint: spec.hint }))}
          values={current}
          onChange={(patch) => canEdit && setValues({ ...current, ...patch })}
        />
        {canEdit && (
          <div className="flex justify-end">
            <Button
              disabled={!Object.keys(body).length || send.isPending}
              onClick={() => {
                void run(() => send.mutateAsync({ method, path, body }), t("settings.saved")).then((ok) => ok && setValues(null));
              }}
            >
              {t("kit.save")}
            </Button>
          </div>
        )}
      </div>
    </QueryBlock>
  );
}

function ItemParamsTab() {
  const { t } = useTranslation("restaurant/production");
  const canEdit = useCan(PPL.config);
  const query = ppl.useAreaList<{ item_id: string; item_name?: string | null; batch_size?: string | null; shelf_life_days?: number | null; min_order_qty?: string | null; lead_time_days?: number | null }>(["item-params"], `${PCONFIG}/item-params`);
  const send = ppl.useAreaSend();
  const [editing, setEditing] = useState<Record<string, unknown> | "new" | null>(null);
  const specs: FieldSpec[] = [
    { key: "batch_size", label: t("planning.batchSize"), kind: "number", min: 0 },
    { key: "shelf_life_days", label: t("planning.shelfLife"), kind: "int", min: 0 },
    { key: "min_order_qty", label: t("planning.moq"), kind: "number", min: 0 },
    { key: "lead_time_days", label: t("planning.leadTime"), kind: "int", min: 0 },
  ];
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canEdit && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("planning.addItem")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("planning.noItems")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.item_id}
          columns={[
            { key: "item", label: t("pick.item"), render: (row) => <bdi className="font-semibold text-fg">{row.item_name ?? "—"}</bdi> },
            { key: "batch", label: t("planning.batchSize"), end: true, render: (row) => <bdi dir="ltr">{qty(row.batch_size)}</bdi> },
            { key: "shelf", label: t("planning.shelfLife"), end: true, render: (row) => row.shelf_life_days ?? "—" },
            { key: "moq", label: t("planning.moq"), end: true, render: (row) => <bdi dir="ltr">{qty(row.min_order_qty)}</bdi> },
            { key: "lead", label: t("planning.leadTime"), end: true, render: (row) => row.lead_time_days ?? "—" },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canEdit ? (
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
          title={editing === "new" ? t("planning.addItem") : String(editing.item_name ?? t("kit.edit"))}
          initial={editing === "new" ? {} : formValues(specs, editing)}
          specs={editing === "new" ? [{ key: "item_id", label: t("pick.item"), kind: "item", required: true }, ...specs] : specs}
          onSubmit={(values) => {
            const itemId = editing === "new" ? values.item_id : String(editing.item_id);

            return send.mutateAsync({ method: "put", path: `${PCONFIG}/item-params/${itemId}`, body: formBody(specs, values) });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function RecipeParamsTab() {
  const { t } = useTranslation("restaurant/production");
  const canEdit = useCan(PPL.config);
  const nameOf = useRecipeName();
  const recipes = useRecipes({ status: "active" });
  const branchId = useCurrentBranchId();
  const query = ppl.useAreaList<{ recipe_id: string; recipe_name?: string | null; station_id?: string | null; station_name?: string | null; minutes_per_batch?: number | null; batch_size?: string | null; is_plannable?: boolean }>(["recipe-params"], `${PCONFIG}/recipe-params`);
  const send = ppl.useAreaSend();
  const [editing, setEditing] = useState<Record<string, unknown> | "new" | null>(null);
  const specs: FieldSpec[] = [
    { key: "station_id", label: t("orders.station"), kind: "station" },
    { key: "minutes_per_batch", label: t("planning.minutes"), kind: "int", min: 0 },
    { key: "batch_size", label: t("planning.batchSize"), kind: "number", min: 0 },
    { key: "is_plannable", label: t("planning.plannable"), kind: "switch" },
  ];
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      {canEdit && (
        <Button
          size="sm"
          onClick={() => setEditing("new")}
        >
          {t("planning.addRecipe")}
        </Button>
      )}
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("planning.noRecipes")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.recipe_id}
          columns={[
            { key: "recipe", label: t("orders.recipe"), render: (row) => <bdi className="font-semibold text-fg">{row.recipe_name ?? nameOf((recipes.data ?? []).find((recipe) => recipe.id === row.recipe_id) ?? { name: "" })}</bdi> },
            { key: "station", label: t("orders.station"), render: (row) => <bdi>{row.station_name ?? "—"}</bdi> },
            { key: "minutes", label: t("planning.minutes"), end: true, render: (row) => row.minutes_per_batch ?? "—" },
            { key: "batch", label: t("planning.batchSize"), end: true, render: (row) => <bdi dir="ltr">{qty(row.batch_size)}</bdi> },
            { key: "plan", label: t("planning.plannable"), render: (row) => (row.is_plannable ? t("kit.yes") : t("kit.no")) },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canEdit ? (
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
          title={editing === "new" ? t("planning.addRecipe") : t("kit.edit")}
          initial={{ ...(editing === "new" ? { is_plannable: "true" } : formValues(specs, editing)), branch_id: branchId }}
          specs={editing === "new" ? [{ key: "recipe_id", label: t("orders.recipe"), kind: "recipe", required: true }, ...specs] : specs}
          onSubmit={(values) => {
            const recipeId = editing === "new" ? values.recipe_id : String(editing.recipe_id);

            return send.mutateAsync({ method: "put", path: `${PCONFIG}/recipe-params/${recipeId}`, body: formBody(specs, values) });
          }}
          onOpenChange={() => setEditing(null)}
        />
      )}
    </div>
  );
}

function CapacityTab() {
  const { t } = useTranslation("restaurant/production");
  const canEdit = useCan(PPL.config);
  const current = useCurrentBranchId();
  const [branchId, setBranchId] = useState(current);
  const query = ppl.useAreaList<{ id: string; station_id: string; station_name?: string | null; shift_template_id?: string | null; shift_name?: string | null; capacity_minutes: number }>(["capacity", branchId], `${PCONFIG}/station-capacity`, { branch_id: branchId || undefined });
  const send = ppl.useAreaSend();
  const run = useRun();
  const [adding, setAdding] = useState(false);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <FilterRow>
        <FilterBranch
          value={branchId}
          onChange={setBranchId}
        />
        {canEdit && branchId && <Button onClick={() => setAdding(true)}>{t("planning.addCapacity")}</Button>}
      </FilterRow>
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("planning.noCapacity")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "station", label: t("orders.station"), render: (row) => <bdi className="font-semibold text-fg">{row.station_name ?? "—"}</bdi> },
            { key: "shift", label: t("planning.shift"), render: (row) => <bdi>{row.shift_name ?? t("planning.allShifts")}</bdi> },
            { key: "minutes", label: t("planning.capacityMinutes"), end: true, render: (row) => row.capacity_minutes },
            {
              key: "act",
              label: <span className="sr-only">{t("kit.actions")}</span>,
              render: (row) =>
                canEdit ? (
                  <IconButton
                    aria-label={t("kit.delete")}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => void run(() => send.mutateAsync({ method: "delete", path: `${PCONFIG}/station-capacity/${row.id}` }))}
                  />
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {adding && (
        <SpecSheet
          title={t("planning.addCapacity")}
          initial={{ branch_id: branchId }}
          specs={[
            { key: "station_id", label: t("orders.station"), kind: "station", required: true },
            { key: "capacity_minutes", label: t("planning.capacityMinutes"), kind: "int", required: true, min: 0 },
          ]}
          onSubmit={(values) => send.mutateAsync({ method: "put", path: `${PCONFIG}/station-capacity`, body: { branch_id: branchId, station_id: values.station_id, capacity_minutes: Number(values.capacity_minutes) } })}
          onOpenChange={() => setAdding(false)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * PLANNING SETTINGS — /production/planning-settings (K3 §2, §7)
 * ==========================================
 */
export function PlanningSettingsPage() {
  const { t } = useTranslation("restaurant/production");
  const canConfigure = useCan(PPL.settingsConfigure);
  const canCfo = useCan(PPL.changeManage);
  const number = (key: string, min?: number, max?: number): FieldSpec => ({ key, label: t(`planning.fields.${key}`), hint: t(`planning.hints.${key}`, { defaultValue: "" }) || undefined, kind: "number", min, max });
  const int = (key: string, min?: number, max?: number): FieldSpec => ({ ...number(key, min, max), kind: "int" });
  const specs: FieldSpec[] = [
    number("cfo_cost_delta_threshold_pct", 0),
    number("sensory_pass_score", 1, 5),
    int("monitoring_days", 7, 30),
    number("monitor_threshold_pct", 0),
    int("monitor_critical_days", 1),
    number("capacity_alert_pct", 0),
    number("deviation_note_pct", 0),
    number("readiness_min_pct", 0, 100),
    int("waste_repeat_count", 1),
    int("waste_repeat_days", 1),
    int("escalation_days", 1),
    number("yield_alert_pct", 0),
    int("yield_alert_periods", 1),
    { key: "strict_maker_checker", label: t("planning.fields.strict_maker_checker"), hint: t("planning.hints.strict_maker_checker"), kind: "switch" },
    { key: "prefer_transfer", label: t("planning.fields.prefer_transfer"), hint: t("planning.hints.prefer_transfer"), kind: "switch" },
  ];

  return (
    <TabbedPage
      title={t("planning.title")}
      description={t("planning.description")}
      label={t("planning.title")}
      tabs={[
        {
          value: "general",
          label: t("settings.general"),
          content: (
            <SettingsForm
              path={`${PCONFIG}/settings`}
              specs={specs}
              canEdit={canConfigure}
            />
          ),
        },
        { value: "items", label: t("planning.items"), content: <ItemParamsTab /> },
        { value: "recipes", label: t("planning.recipes"), content: <RecipeParamsTab /> },
        { value: "capacity", label: t("planning.capacity"), content: <CapacityTab /> },
        {
          value: "cfo",
          label: t("planning.cfo"),
          content: (
            <SettingsForm
              path={`${PROPOSALS}/settings/cfo-threshold`}
              specs={[{ key: "threshold_pct", label: t("planning.fields.cfo_cost_delta_threshold_pct"), kind: "number", min: 0, hint: t("planning.cfoHint") }]}
              canEdit={canCfo}
            />
          ),
        },
      ]}
    />
  );
}
