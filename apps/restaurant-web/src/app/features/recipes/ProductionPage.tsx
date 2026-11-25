import {
  useState,
} from "react";

import {
  CookingPot,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatMenuPrice,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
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
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useLocations,
} from "../inventory/locations/locations.queries";

import {
  useWarehouses,
} from "../inventory/warehouses/warehouses.queries";

import {
  useMenuSettings,
} from "../menu/menu-common";

import {
  TextSheet,
} from "./RecipeDetailPage";

import {
  RCP,
  useProduce,
  useProductionDetail,
  useProductionPreview,
  useProductions,
  useRecipes,
  useReverseProduction,
  type Production,
  useUnitLabel,
  useRecipeName,
} from "./recipes-common";

import {
  closedOrderOf,
  isPositive,
  plainQty,
  toNum,
  money4,
} from "./recipes-logic";

const PAGE = 20;

function today(): string {
  const now = new Date();

  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

/*
 * Make a batch of a prep recipe: see what it
 * needs and what's short first, then make it.
 * The key is made once per open sheet, so a
 * double click makes one batch.
 */
function ProduceSheet({
  onOpenChange,
}: {
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const nameOf =
    useRecipeName();

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const settings =
    useMenuSettings();

  const recipes =
    useRecipes({ recipe_type: "prep", status: "active", branch_id: "head_office" });

  const warehouses =
    useWarehouses();

  const produce =
    useProduce();

  const unit =
    useUnitLabel();

  const idempotency =
    useIdempotencyKey();

  const [
    recipeId,
    setRecipeId,
  ] =
    useState("");

  const [
    warehouseId,
    setWarehouseId,
  ] =
    useState("");

  const [
    planned,
    setPlanned,
  ] =
    useState("");

  const [
    actual,
    setActual,
  ] =
    useState("");

  const [
    expiry,
    setExpiry,
  ] =
    useState("");

  const [
    locationId,
    setLocationId,
  ] =
    useState("");

  const [
    notes,
    setNotes,
  ] =
    useState("");

  const [
    tried,
    setTried,
  ] =
    useState(false);

  const locations =
    useLocations(warehouseId || null, { enabled: Boolean(warehouseId) });

  const qty =
    useDebouncedValue(planned, 400);

  const ready =
    Boolean(recipeId && warehouseId && isPositive(qty));

  const preview =
    useProductionPreview({ recipe_id: recipeId, warehouse_id: warehouseId, planned_qty: ready ? toNum(qty) : 0 }, ready);

  const currency =
    settings.data?.base_currency ?? "";

  const problems = {
    recipe: !recipeId ? "errors.recipe" : undefined,
    warehouse: !warehouseId ? "errors.warehouse" : undefined,
    planned: !isPositive(planned) ? "errors.positive" : undefined,
    actual: actual.trim() && !isPositive(actual) ? "errors.positive" : undefined,
    expiry: !expiry ? "errors.expiry" : expiry < today() ? "errors.expiryPast" : undefined,
  };

  const shown =
    (field: keyof typeof problems) => (tried && problems[field] ? t(problems[field]) : undefined);

  const usable =
    (warehouses.data ?? []).filter((row) => !row.isSystem && row.isActive && row.status !== "frozen");

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("production.newTitle")}
      description={t("production.newHint")}
      submitLabel={t("production.make")}
      submitDisabled={preview.data ? !preview.data.can_produce : false}
      isSubmitting={produce.isPending}
      isDirty={Boolean(recipeId || planned)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.values(problems).some(Boolean)) return;

        try {
          const made = await produce.mutateAsync({
            key: idempotency.key,
            body: {
              recipe_id: recipeId,
              warehouse_id: warehouseId,
              planned_qty: toNum(planned),
              ...(actual.trim() ? { actual_qty: toNum(actual) } : {}),
              expiry_date: expiry,
              ...(locationId ? { location_id: locationId } : {}),
              ...(notes.trim() ? { notes: notes.trim() } : {}),
            },
          });

          toast.success(t("production.made", { no: made.production_no }));
          onOpenChange();
        } catch (error) {
          showError(error);
          idempotency.renewAfter(error);
        }
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="prod-recipe"
          label={t("production.recipe")}
          required
          error={shown("recipe")}
        >
          <Select
            aria-label={t("production.recipe")}
            dir={i18n.dir()}
            value={recipeId}
            placeholder={t("production.chooseRecipe")}
            onValueChange={setRecipeId}
            options={(recipes.data ?? []).map((row) => ({ value: row.id, label: nameOf(row) }))}
          />
        </FormField>
        <FormField
          id="prod-warehouse"
          label={t("production.warehouse")}
          required
          error={shown("warehouse")}
        >
          <Select
            aria-label={t("production.warehouse")}
            dir={i18n.dir()}
            value={warehouseId}
            placeholder={t("production.chooseWarehouse")}
            onValueChange={(next) => {
              setWarehouseId(next);
              setLocationId("");
            }}
            options={usable.map((row) => ({ value: row.id, label: row.name }))}
          />
        </FormField>
        <FormField
          id="prod-planned"
          label={preview.data ? t("production.plannedIn", { unit: unit(preview.data.qty_uom_code) }) : t("production.planned")}
          required
          error={shown("planned")}
        >
          <Input
            id="prod-planned"
            inputMode="decimal"
            dir="ltr"
            value={planned}
            onChange={(event) => setPlanned(event.target.value)}
          />
        </FormField>
        <FormField
          id="prod-actual"
          label={t("production.actual")}
          description={t("production.actualHint")}
          error={shown("actual")}
        >
          <Input
            id="prod-actual"
            inputMode="decimal"
            dir="ltr"
            value={actual}
            onChange={(event) => setActual(event.target.value)}
          />
        </FormField>
        <FormField
          id="prod-expiry"
          label={t("production.expiry")}
          required
          error={shown("expiry")}
        >
          <Input
            id="prod-expiry"
            type="date"
            dir="ltr"
            min={today()}
            value={expiry}
            onChange={(event) => setExpiry(event.target.value)}
          />
        </FormField>
        <FormField
          id="prod-location"
          label={t("production.location")}
          description={t("production.locationHint")}
        >
          <Select
            aria-label={t("production.location")}
            dir={i18n.dir()}
            value={locationId || "default"}
            disabled={!warehouseId}
            onValueChange={(next) => setLocationId(next === "default" ? "" : next)}
            options={[{ value: "default", label: t("production.defaultLocation") }, ...(locations.data ?? []).filter((row) => row.isActive).map((row) => ({ value: row.id, label: row.name }))]}
          />
        </FormField>
      </div>
      <FormField
        id="prod-notes"
        label={t("ingredients.notes")}
      >
        <Input
          id="prod-notes"
          maxLength={300}
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
        />
      </FormField>

      {ready && preview.isPending && <Skeleton className="h-32 w-full" />}
      {ready && preview.isError && (
        <QueryErrorState
          error={preview.error}
          onRetry={() => {
            void preview.refetch();
          }}
        />
      )}
      {preview.data && ready && (
        <div className="space-y-3">
          {!preview.data.can_produce && (
            <InfoBanner
              tone="warning"
              title={t("production.short")}
            />
          )}
          {preview.data.is_branch_copy && (
            <InfoBanner
              tone="info"
              title={t("production.branchCopy")}
            />
          )}
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("ingredients.item")}</TableHead>
                  <TableHead>{t("production.needed")}</TableHead>
                  <TableHead>{t("production.onHand")}</TableHead>
                  <TableHead>{t("production.estimate")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {preview.data.lines.map((line) => {
                  const short = Number(line.shortage) > 0;

                  return (
                    <TableRow
                      key={line.inventory_item_id}
                      className={short ? "bg-danger/10" : undefined}
                    >
                      <TableCell>
                        <bdi className="font-semibold text-fg">{line.item_name}</bdi>
                        {short && <span className="block type-caption text-danger">{t("production.shortBy", { qty: `${plainQty(line.shortage)} ${unit(line.base_uom_code)}` })}</span>}
                      </TableCell>
                      <TableCell dir="ltr" className="text-end">{`${plainQty(line.required_qty)} ${unit(line.base_uom_code)}`}</TableCell>
                      <TableCell dir="ltr" className="text-end">{`${plainQty(line.on_hand)} ${unit(line.base_uom_code)}`}</TableCell>
                      <TableCell>
                        {line.cost_missing ? <Badge variant="warning">{t("cost.noCost")}</Badge> : formatMenuPrice(money4(line.estimated_cost), currency, language)}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
          <p className="type-body-sm text-fg">
            {t("production.estimateTotal", { total: formatMenuPrice(money4(preview.data.estimated_cost), currency, language), unit: formatMenuPrice(money4(preview.data.estimated_unit_cost), currency, language) })}
          </p>
        </div>
      )}
    </FormSheet>
  );
}

function ProductionSheet({
  id,
  onOpenChange,
}: {
  id: string;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const nameOf =
    useRecipeName();

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const canMake =
    useCan(RCP.productionCreate);

  const query =
    useProductionDetail(id);

  const reverse =
    useReverseProduction();

  const unit =
    useUnitLabel();

  const [
    reversing,
    setReversing,
  ] =
    useState(false);

  const row =
    query.data;

  const currency =
    row?.currency_code ?? "";

  return (
    <>
      <FormSheet
        open
        onOpenChange={onOpenChange}
        title={row ? t("production.detailTitle", { no: row.production_no }) : t("production.detail")}
        submitLabel={t("production.reverse")}
        submitVariant="destructive"
        submitDisabled={!row || Boolean(row.reversed_at) || !canMake}
        isSubmitting={reverse.isPending}
        isDirty={false}
        size="lg"
        onSubmit={async () => setReversing(true)}
      >
        {query.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : query.isError ? (
          <QueryErrorState
            error={query.error}
            onRetry={() => {
              void query.refetch();
            }}
          />
        ) : row ? (
          <div className="space-y-4">
            {row.reversed_at && (
              <InfoBanner
                tone="warning"
                title={t("production.reversedAt", { time: formatDateTime(row.reversed_at, language) })}
                description={row.reverse_reason ?? undefined}
              />
            )}
            {(row.warnings ?? []).map((code) => (
              <InfoBanner
                key={code}
                tone="warning"
                title={t(`production.warnings.${code}`, { defaultValue: code })}
              />
            ))}
            <dl className="grid gap-3 type-body-sm sm:grid-cols-3">
              {[
                [t("production.recipe"), nameOf(row)],
                [t("production.warehouse"), row.warehouse_name],
                [t("production.when"), formatDateTime(row.produced_at, language)],
                [t("production.planned"), `${plainQty(row.planned_qty)} ${unit(row.qty_uom_code)}`],
                [t("production.actual"), `${plainQty(row.actual_qty)} ${unit(row.qty_uom_code)} (${plainQty(row.yield_pct)}%)`],
                [t("production.expiry"), formatDate(row.expiry_date, language)],
                [t("production.totalCost"), formatMenuPrice(money4(row.total_cost), currency, language)],
                [t("production.unitCost", { unit: unit(row.base_uom_code) }), formatMenuPrice(money4(row.unit_cost), currency, language)],
              ].map(([label, text]) => (
                <div key={label}>
                  <dt className="text-fg-secondary">{label}</dt>
                  <dd className="font-semibold text-fg"><bdi>{text}</bdi></dd>
                </div>
              ))}
            </dl>
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t("ingredients.item")}</TableHead>
                    <TableHead>{t("production.used")}</TableHead>
                    <TableHead>{t("cost.lineCost")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(row.lines ?? []).map((line) => (
                    <TableRow key={line.id}>
                      <TableCell><bdi>{line.item_name}</bdi></TableCell>
                      <TableCell dir="ltr" className="text-end">{`${plainQty(line.base_qty)} ${unit(line.base_uom_code)}`}</TableCell>
                      <TableCell>{formatMenuPrice(money4(line.total_cost), currency, language)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {row.notes && <p className="type-body-sm text-fg-secondary">{row.notes}</p>}
          </div>
        ) : null}
      </FormSheet>

      {reversing && row && (
        <TextSheet
          title={t("production.reverseTitle", { no: row.production_no })}
          label={t("approvals.reason")}
          submitLabel={t("production.reverse")}
          destructive
          isSubmitting={reverse.isPending}
          onOpenChange={() => setReversing(false)}
          onSubmit={async (reason) => {
            try {
              await reverse.mutateAsync({ id: row.id, reason });
              toast.success(t("production.reversed"));
              setReversing(false);
            } catch (error) {
              const orderNo = closedOrderOf(error);

              if (orderNo !== null) {
                toast.error(t("production.reopenOrderFirst"), { description: orderNo ? t("production.reopenOrderFirstHint", { order: orderNo }) : t("production.reopenOrderFirstHintNoNumber") });

                return;
              }

              showError(error);
            }
          }}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * BATCHES — /recipes/production (§11, v1.5 §3.6)
 * ==========================================
 */
export function ProductionPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const nameOf =
    useRecipeName();

  const language =
    i18n.resolvedLanguage ?? "en";

  const canMake =
    useCan(RCP.productionCreate);

  const list =
    useListUrlState(["recipe", "warehouse", "from", "to"]);

  const recipes =
    useRecipes({ recipe_type: "prep" });

  const warehouses =
    useWarehouses();

  const query =
    useProductions({ recipe_id: list.filters.recipe, warehouse_id: list.filters.warehouse, from: list.filters.from, to: list.filters.to, page: list.page, limit: PAGE });

  const [
    making,
    setMaking,
  ] =
    useState(false);

  const [
    open,
    setOpen,
  ] =
    useState<string | null>(null);

  const rows: Production[] =
    query.data?.items ?? [];

  const unit =
    useUnitLabel();

  const pageCount =
    Math.max(1, Math.ceil((query.data?.total ?? 0) / PAGE));

  return (
    <>
      <ListPageTemplate
        title={t("production.title")}
        description={t("production.description")}
        primaryAction={
          canMake ? (
            <Button onClick={() => setMaking(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("production.new")}
            </Button>
          ) : undefined
        }
        filters={
          <>
            <Select
              aria-label={t("production.recipe")}
              dir={i18n.dir()}
              value={list.filters.recipe ?? "all"}
              onValueChange={(value) => list.setFilter("recipe", value === "all" ? null : value)}
              options={[{ value: "all", label: t("production.allRecipes") }, ...(recipes.data ?? []).filter((row) => !row.branch_id).map((row) => ({ value: row.id, label: nameOf(row) }))]}
            />
            <Select
              aria-label={t("production.warehouse")}
              dir={i18n.dir()}
              value={list.filters.warehouse ?? "all"}
              onValueChange={(value) => list.setFilter("warehouse", value === "all" ? null : value)}
              options={[{ value: "all", label: t("production.allWarehouses") }, ...(warehouses.data ?? []).filter((row) => !row.isSystem).map((row) => ({ value: row.id, label: row.name }))]}
            />
            <Input
              type="date"
              dir="ltr"
              aria-label={t("production.from")}
              value={list.filters.from ?? ""}
              onChange={(event) => list.setFilter("from", event.target.value || null)}
            />
            <Input
              type="date"
              dir="ltr"
              aria-label={t("production.to")}
              value={list.filters.to ?? ""}
              onChange={(event) => list.setFilter("to", event.target.value || null)}
            />
          </>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.filters.recipe || list.filters.warehouse || list.filters.from || list.filters.to)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <CookingPot
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("production.empty"),
          description: t("production.emptyHint"),
        }}
        pagination={{ page: Math.min(list.page, pageCount), pageCount, onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("production.batch")}</TableHead>
                <TableHead>{t("production.recipe")}</TableHead>
                <TableHead>{t("production.warehouse")}</TableHead>
                <TableHead>{t("production.actual")}</TableHead>
                <TableHead>{t("production.when")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <button
                      type="button"
                      className="font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:underline"
                      onClick={() => setOpen(row.id)}
                    >
                      <bdi dir="ltr">{row.production_no}</bdi>
                    </button>
                    {row.reversed_at && <Badge variant="neutral" className="ms-2">{t("production.reversedShort")}</Badge>}
                  </TableCell>
                  <TableCell><bdi>{nameOf(row)}</bdi></TableCell>
                  <TableCell><bdi>{row.warehouse_name}</bdi></TableCell>
                  <TableCell dir="ltr" className="text-end">{`${plainQty(row.actual_qty)} ${unit(row.qty_uom_code)}`}</TableCell>
                  <TableCell>{formatDateTime(row.produced_at, language)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {making && <ProduceSheet onOpenChange={() => setMaking(false)} />}
      {open && (
        <ProductionSheet
          id={open}
          onOpenChange={() => setOpen(null)}
        />
      )}
    </>
  );
}
