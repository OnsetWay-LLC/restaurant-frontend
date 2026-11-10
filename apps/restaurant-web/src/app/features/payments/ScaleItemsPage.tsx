import {
  useMemo,
  useState,
} from "react";

import {
  Pencil,
  Plus,
  Scale as ScaleIcon,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useAllItems,
} from "../inventory/items/items.queries";

import {
  useItems as useMenuItems,
} from "../menu/items/items";

import {
  SCL,
  useDeleteItemConfig,
  useSaveItemConfig,
  useScaleItemConfigs,
} from "./payments-api";

import {
  WEIGHT_UNITS,
  formatWeight,
  itemConfigBody,
  itemConfigProblems,
  itemConfigValues,
  type ItemConfigField,
  type ItemConfigValues,
} from "./payments.logic";

import type {
  ScaleItemConfig,
} from "./payments-types";

import {
  FilterBox,
  ToneBadge,
} from "./payments-ui";

function ItemConfigSheet({
  row,
  nameOf,
  onClose,
}: {
  row: ScaleItemConfig | null;
  nameOf: (scope: string, id: string) => string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useSaveItemConfig();
  const [values, setValues] = useState<ItemConfigValues>(() => itemConfigValues(row));
  const [tried, setTried] = useState(false);
  const [search, setSearch] = useState("");
  const debounced = useDebouncedValue(search, 300);
  const menu = useMenuItems({ search: debounced || undefined, limit: 50 });
  const stock = useAllItems(values.scope === "inventory");
  const problems = itemConfigProblems(values);
  const set = (patch: Partial<ItemConfigValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: ItemConfigField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const options =
    values.scope === "menu"
      ? (menu.data?.items ?? []).map((item) => ({ value: item.id, label: item.name, keywords: item.sku ? [item.sku] : [] }))
      : (stock.data ?? []).filter((item) => item.status !== "archived").map((item) => ({ value: item.id, label: item.name, keywords: [item.sku] }));
  const selectedLabel = values.item_id ? (options.find((option) => option.value === values.item_id)?.label ?? nameOf(values.scope, values.item_id) ?? row?.item_name ?? undefined) : undefined;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(row ? "scaleItems.edit" : "scaleItems.add")}
      description={t("scaleItems.addHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(itemConfigValues(row))}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync(itemConfigBody(values));
          toast.success(t("scaleItems.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="sci-scope" label={t("scaleItems.scope")} description={row ? t("scaleItems.keyLocked") : undefined}>
        <SegmentedControl aria-label={t("scaleItems.scope")} dir={i18n.dir()} value={values.scope} disabled={Boolean(row)} onValueChange={(scope) => set({ scope: scope as ItemConfigValues["scope"], item_id: "" })} options={(["menu", "inventory"] as const).map((value) => ({ value, label: t(`scaleItems.scopes.${value}`), description: t(`scaleItems.scopeHints.${value}`) }))} />
      </FormField>
      <FormField id="sci-item" label={t("scaleItems.item")} required error={error("item_id")}>
        <Combobox
          id="sci-item"
          options={options}
          value={values.item_id}
          disabled={Boolean(row)}
          onValueChange={(id) => set({ item_id: id })}
          onQueryChange={values.scope === "menu" ? setSearch : undefined}
          placeholder={t("scaleItems.chooseItem")}
          emptyLabel={t("scaleItems.noItems")}
          isLoading={values.scope === "menu" ? menu.isFetching : stock.isPending}
          loadingLabel={t("common.loading")}
          selectedLabel={selectedLabel}
          isInvalid={Boolean(error("item_id"))}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="sci-unit" label={t("scaleItems.weighUnit")}>
          <Select aria-label={t("scaleItems.weighUnit")} dir={i18n.dir()} value={values.weigh_unit} onValueChange={(unit) => set({ weigh_unit: unit })} options={WEIGHT_UNITS.map((value) => ({ value, label: t(`scales.units.${value}`) }))} />
        </FormField>
        <FormField id="sci-tolerance" label={t("scaleItems.tolerance")} description={t("scaleItems.toleranceHint")} error={error("tolerance_pct")}>
          <Input id="sci-tolerance" inputMode="decimal" dir="ltr" placeholder="2" value={values.tolerance_pct} onChange={(event) => set({ tolerance_pct: event.target.value })} />
        </FormField>
      </div>
      <FormField id="sci-tare" label={t("scaleItems.tareDefault")} description={t("scaleItems.tareDefaultHint")} error={error("tare_default")}>
        <Input id="sci-tare" inputMode="decimal" dir="ltr" placeholder="0.050" value={values.tare_default} onChange={(event) => set({ tare_default: event.target.value })} />
      </FormField>
      <label className="flex items-start gap-2 type-body-sm text-fg">
        <Switch checked={values.require_scale} onCheckedChange={(value) => set({ require_scale: value })} />
        <span>
          {t("scaleItems.requireScale")}
          <span className="block type-caption text-fg-secondary">{t("scaleItems.requireScaleHint")}</span>
        </span>
      </label>
    </FormSheet>
  );
}

/*
 * ==========================================
 * SOLD / RECEIVED BY WEIGHT — /payments/scale-items (N1_PAY §8.1)
 * ==========================================
 *
 * Which menu items (till) and stock items
 * (goods receipt) are weighed, the default
 * tare and the allowed difference.
 */
export function ScaleItemsPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useErrorToast();
  const canManage = useCan(SCL.manage);
  const query = useScaleItemConfigs();
  const remove = useDeleteItemConfig();
  const menu = useMenuItems({ limit: 100 });
  const stock = useAllItems();
  const [scope, setScope] = useState("");
  const [editing, setEditing] = useState<ScaleItemConfig | "new" | null>(null);
  const [deleting, setDeleting] = useState<ScaleItemConfig | null>(null);
  const all = query.data?.items ?? [];
  const rows = all.filter((row) => !scope || row.scope === scope);
  const menuNames = useMemo(() => new Map((menu.data?.items ?? []).map((item) => [item.id, item.name])), [menu.data]);
  const stockNames = useMemo(() => new Map((stock.data ?? []).map((item) => [item.id, item.name])), [stock.data]);
  const nameOf = (rowScope: string, id: string) => (rowScope === "menu" ? menuNames.get(id) : stockNames.get(id)) ?? null;

  return (
    <>
      <ListPageTemplate
        title={t("scaleItems.title")}
        description={t("scaleItems.description")}
        total={rows.length}
        primaryAction={
          canManage ? (
            <Button onClick={() => setEditing("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("scaleItems.add")}
            </Button>
          ) : undefined
        }
        filters={
          <FilterBox>
            <Select aria-label={t("scaleItems.scope")} dir={i18n.dir()} value={scope || "all"} onValueChange={(value) => setScope(value === "all" ? "" : value)} options={[{ value: "all", label: t("scaleItems.allScopes") }, { value: "menu", label: t("scaleItems.scopes.menu") }, { value: "inventory", label: t("scaleItems.scopes.inventory") }]} />
          </FilterBox>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(scope)}
        onClearFilters={() => setScope("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <ScaleIcon aria-hidden="true" className="size-6" />, title: t("scaleItems.empty"), description: t("scaleItems.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("scaleItems.item")}</TableHead>
                <TableHead>{t("scaleItems.scope")}</TableHead>
                <TableHead>{t("scaleItems.weighUnit")}</TableHead>
                <TableHead>{t("scaleItems.tareDefault")}</TableHead>
                <TableHead>{t("scaleItems.tolerance")}</TableHead>
                <TableHead>{t("scaleItems.requireScaleShort")}</TableHead>
                {canManage && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-semibold"><bdi>{row.item_name || nameOf(row.scope, row.item_id) || t("scaleItems.unknownItem")}</bdi></TableCell>
                  <TableCell>{t(`scaleItems.scopes.${row.scope}`, { defaultValue: "—" })}</TableCell>
                  <TableCell>{row.weigh_unit ? t(`scales.units.${row.weigh_unit}`, { defaultValue: row.weigh_unit }) : "—"}</TableCell>
                  <TableCell className="tabular-nums"><bdi>{row.tare_default ? formatWeight(row.tare_default, row.weigh_unit, language) : "—"}</bdi></TableCell>
                  <TableCell className="tabular-nums"><bdi dir="ltr">{`${new Intl.NumberFormat(language, { maximumFractionDigits: 2 }).format(Number(row.tolerance_pct ?? 2))}%`}</bdi></TableCell>
                  <TableCell><ToneBadge tone={row.require_scale === false ? "neutral" : "info"}>{t(row.require_scale === false ? "common.no" : "common.yes")}</ToneBadge></TableCell>
                  {canManage && (
                    <TableCell>
                      <div className="flex gap-1">
                        <IconButton variant="ghost" aria-label={t("scaleItems.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />
                        <IconButton variant="ghost" aria-label={t("common.delete")} icon={<Trash2 />} onClick={() => setDeleting(row)} />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && <ItemConfigSheet row={editing === "new" ? null : editing} nameOf={nameOf} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={() => setDeleting(null)}
          title={t("scaleItems.deleteTitle")}
          description={t("scaleItems.deleteHint", { name: deleting.item_name || nameOf(deleting.scope, deleting.item_id) || t("scaleItems.unknownItem") })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.deleting")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("scaleItems.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
