import {
  useState,
} from "react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  Barcode,
  Package,
  Pencil,
  Plus,
  Star,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";
import {
  fieldErrorText,
  QueryErrorState,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  FormField,
  IconButton,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  todayDay,
} from "../../../../lib/calendar-day";

import {
  FormSheet,
} from "../../../../templates/FormSheet";
import {
  PurchaseBarcodesPanel,
} from "../../barcodes/BarcodesPanel";
import {
  PUR,
} from "../../purchasing-permissions";

import {
  ItemPicker,
} from "../../../inventory/items/components/ItemPicker";

import {
  BarcodeScanBox,
} from "../../barcodes/BarcodeScanBox";

import type {
  KnownItem,
} from "../../../inventory/stock/stock.types";

import {
  UnitPicker,
} from "../../../inventory/uom/components/UnitPicker";

import {
  useTaxGroups,
} from "../../../tax/tax.queries";

import {
  itemBody,
  itemSchema,
  itemValues,
  priceState,
  useDeleteSupplierItem,
  useSaveSupplierItem,
  useSupplierItems,
  type ItemValues,
  type SupplierItem,
} from "./supplier-extras";

import {
  overlapConflict,
} from "../../pur-gaps";

const PRICE_TONE = {
  none: "neutral",
  upcoming: "info",
  active: "success",
  expired: "warning",
} as const;

/*
 * ==========================================
 * SUPPLIER — ITEMS & AGREED PRICES (BR-PUR-01)
 * ==========================================
 *
 *  Item           Unit  Code     Agreed price  Min qty  Lead  Valid
 *  ★ Tomato       kg    FV-TOM   0.8500        10       2 d   active
 *
 * One row per item + unit (409
 * SUPPLIER_ITEM_EXISTS). A purchase order
 * line fills its price and tax group from
 * here; ★ = the preferred supplier for that
 * item (only one).
 */
export function SupplierItemsTab({
  supplierId,
  canUpdate,
}: {
  supplierId: string;
  canUpdate: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const items =
    useSupplierItems(supplierId);

  const remove =
    useDeleteSupplierItem(supplierId);

  const showError =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState<SupplierItem | "new" | null>(null);

  const [
    removing,
    setRemoving,
  ] =
    useState<SupplierItem | null>(null);

  const [
    barcodesOf,
    setBarcodesOf,
  ] =
    useState<SupplierItem | null>(null);

  const canScan =
    useCan(PUR.barcodeScan);

  const showActions =
    canUpdate || canScan;

  const groups =
    useTaxGroups();

  const groupName =
    (code: string) => groups.data?.find((group) => group.code === code)?.name ?? code;

  const today =
    todayDay();

  if (items.isPending) return <Skeleton className="h-48 rounded-card" />;

  if (items.isError) {
    return (
      <QueryErrorState
        error={items.error}
        onRetry={() => {
          void items.refetch();
        }}
      />
    );
  }

  const validity =
    (row: SupplierItem) =>
      row.valid_from || row.valid_to
        ? `${row.valid_from ? formatDate(row.valid_from, locale) : "…"} – ${row.valid_to ? formatDate(row.valid_to, locale) : "…"}`
        : t("items.always");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">{t("items.hint")}</p>
        {canUpdate && (
          <Button
            variant="outline"
            onClick={() => setEditing("new")}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("items.add")}
          </Button>
        )}
      </div>

      {items.data.length === 0 ? (
        <EmptyState
          icon={
            <Package
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("items.empty")}
          description={t("items.emptyHint")}
        />
      ) : (
        <div className="overflow-x-auto rounded-card border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("items.columns.item")}</TableHead>
                <TableHead>{t("items.columns.unit")}</TableHead>
                <TableHead className="text-end">{t("items.columns.price")}</TableHead>
                <TableHead className="text-end">{t("items.columns.minQty")}</TableHead>
                <TableHead className="text-end">{t("items.columns.lead")}</TableHead>
                <TableHead>{t("items.columns.validity")}</TableHead>
                {showActions && <TableHead className="w-32"><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.data.map((row) => {
                const state = priceState(row, today);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <div className="flex items-center gap-1.5">
                        {row.is_preferred && (
                          <Star
                            aria-label={t("items.preferred")}
                            className="size-3.5 shrink-0 fill-warning text-warning"
                          />
                        )}
                        <span className="font-medium text-fg">
                          <bdi>{row.item_name ?? "—"}</bdi>
                        </span>
                      </div>
                      {row.supplier_item_code && (
                        <span
                          dir="ltr"
                          className="type-caption text-fg-muted"
                        >
                          {t("items.theirCode", { code: row.supplier_item_code })}
                        </span>
                      )}
                    </TableCell>
                    <TableCell dir="ltr">{row.uom_code ?? "—"}</TableCell>
                    <TableCell className="text-end">
                      {row.agreed_price === null ? (
                        <span className="text-fg-muted">{t("items.noPrice")}</span>
                      ) : (
                        <span
                          dir="ltr"
                          className="tabular-nums"
                        >
                          {row.agreed_price}
                        </span>
                      )}
                      {row.tax_group_code && <span className="block type-caption text-fg-muted">{t("items.taxGroup", { name: groupName(row.tax_group_code) })}</span>}
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{row.min_order_qty === null ? "—" : <span dir="ltr">{Number(row.min_order_qty)}</span>}</TableCell>
                    <TableCell className="text-end">{row.lead_time_days === null ? "—" : t("items.days", { count: row.lead_time_days })}</TableCell>
                    <TableCell>
                      <div className="flex flex-col items-start gap-1">
                        <Badge variant={PRICE_TONE[state]}>{t(`items.state.${state}`)}</Badge>
                        <span className="type-caption text-fg-muted">{validity(row)}</span>
                      </div>
                    </TableCell>
                    {showActions && (
                      <TableCell>
                        <div className="flex justify-end gap-1">
                          {canScan && (
                            <IconButton
                              variant="ghost"
                              aria-label={t("barcodes.ofItem", { name: row.item_name ?? "" })}
                              onClick={() => setBarcodesOf(row)}
                              icon={<Barcode />}
                            />
                          )}
                          {canUpdate && (
                            <>
                              <IconButton
                                variant="ghost"
                                aria-label={t("items.edit", { name: row.item_name ?? "" })}
                                onClick={() => setEditing(row)}
                                icon={<Pencil />}
                              />
                              <IconButton
                                variant="ghost"
                                aria-label={t("items.remove", { name: row.item_name ?? "" })}
                                onClick={() => setRemoving(row)}
                                icon={<Trash2 />}
                              />
                            </>
                          )}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {editing && (
        <SupplierItemSheet
          supplierId={supplierId}
          row={editing === "new" ? null : editing}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}

      {barcodesOf && (
        <Sheet
          open
          onOpenChange={(open) => !open && setBarcodesOf(null)}
        >
          <SheetContent
            title={t("barcodes.ofItem", { name: barcodesOf.item_name ?? "" })}
            description={t("barcodes.supplierHint", { unit: barcodesOf.uom_code ?? "" })}
            closeLabel={t("barcodes.closeInfo")}
            size="md"
          >
            <SheetBody>
              <PurchaseBarcodesPanel
                scope={{ kind: "supplier-item", supplierId, supplierItemId: barcodesOf.id }}
              />
            </SheetBody>
          </SheetContent>
        </Sheet>
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={t("items.removeTitle", { name: removing.item_name ?? "" })}
          description={t("items.removeDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("items.removeConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("items.removed", { name: removing.item_name ?? "" }));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function SupplierItemSheet({
  supplierId,
  row,
  onOpenChange,
}: {
  supplierId: string;
  row: SupplierItem | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const save =
    useSaveSupplierItem(supplierId);

  const groups =
    useTaxGroups();

  const [
    picked,
    setPicked,
  ] =
    useState<KnownItem | null>(row ? { id: row.item_id, name: row.item_name ?? "", sku: null, baseUomId: row.uom_id } : null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ItemValues>({
      schema: itemSchema,
      defaultValues: itemValues(row),
      fieldCodes: {
        ITEM_NOT_FOUND: "item_id",
        INVALID_VALIDITY_PERIOD: "valid_to",
        TAX_GROUP_NOT_FOUND: "tax_group_code",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({ control: form.control }) as ItemValues;

  const onSubmit =
    submit(async (current) => {
      const body = itemBody(current, row);

      if (row && Object.keys(body).length === 0) {
        onOpenChange(false);

        return;
      }

      let saved;

      try {
        saved = await save.mutateAsync({ id: row?.id, body });
      } catch (error) {
        /*
         * PUR Gaps §2: several periods per item and
         * unit are fine as long as they don't
         * overlap — name the one it clashes with.
         */
        const clash = overlapConflict(error);

        if (!clash) throw error;

        form.setError(
          "valid_from",
          { type: "server", message: t("gaps.items.overlap", { from: clash.from ? formatDate(clash.from, locale) : t("gaps.items.open"), to: clash.to ? formatDate(clash.to, locale) : t("gaps.items.open") }) },
          { shouldFocus: true },
        );

        return;
      }

      toast.success(t(row ? "items.saved" : "items.added", { name: picked?.name ?? row?.item_name ?? saved.item_name ?? "" }));
      onOpenChange(false);
    });

  const groupOptions =
    (groups.data ?? [])
      .filter((group) => group.isActive || group.code === values.tax_group_code)
      .map((group) => ({ value: group.code, label: group.name }));

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={row ? t("items.editTitle", { name: row.item_name ?? "" }) : t("items.addTitle")}
      description={t("gaps.items.formDescription")}
      submitLabel={row ? t("common.save") : t("items.add")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {/*
        * X4: a scan fills the item, its unit and
        * tax group (new link only).
        */}
      {!row && (
        <BarcodeScanBox
          mode="pick"
          supplierId={supplierId}
          onScanned={(scanned, result) => {
            setPicked({ id: scanned.item_id, name: scanned.item_name, sku: result.item.sku, baseUomId: result.unit.uom_id } as KnownItem);
            form.setValue("item_id", scanned.item_id, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
            form.setValue("uom_id", scanned.uom_id, { shouldDirty: true });

            if (scanned.tax_group_code && !form.getValues("tax_group_code")) {
              form.setValue("tax_group_code", scanned.tax_group_code, { shouldDirty: true });
            }
          }}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="item_id"
          render={({ field }) => (
            <FormField
              id="sup-item"
              label={t("items.fields.item")}
              required
              error={fieldErrorText(errors.item_id, t)}
            >
              <ItemPicker
                id="sup-item"
                value={field.value}
                selected={picked}
                placeholder={t("items.pickItem")}
                isInvalid={Boolean(errors.item_id)}
                disabled={Boolean(row)}
                onBlur={field.onBlur}
                onSelect={(item) => {
                  setPicked(item);
                  field.onChange(item?.id ?? "");

                  if (item && !form.getValues("uom_id")) form.setValue("uom_id", item.baseUomId, { shouldDirty: true });
                }}
              />
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="uom_id"
          render={({ field }) => (
            <FormField
              id="sup-unit"
              label={t("items.fields.unit")}
              required
              error={fieldErrorText(errors.uom_id, t)}
            >
              <UnitPicker
                id="sup-unit"
                value={field.value}
                placeholder={t("items.pickUnit")}
                isInvalid={Boolean(errors.uom_id)}
                disabled={Boolean(row)}
                onBlur={field.onBlur}
                onChange={field.onChange}
              />
            </FormField>
          )}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="sup-price"
          label={t("items.fields.price")}
          description={t("items.priceHint")}
          error={fieldErrorText(errors.agreed_price, t)}
        >
          <Input
            id="sup-price"
            inputMode="decimal"
            dir="ltr"
            isInvalid={Boolean(errors.agreed_price)}
            {...form.register("agreed_price")}
          />
        </FormField>
        <Controller
          control={form.control}
          name="tax_group_code"
          render={({ field }) => (
            <FormField
              id="sup-tax"
              label={t("items.fields.taxGroup")}
              description={t("items.taxHint")}
              error={fieldErrorText(errors.tax_group_code, t)}
            >
              <Select
                aria-label={t("items.fields.taxGroup")}
                dir={i18n.dir()}
                value={field.value}
                placeholder={t("items.pickTax")}
                onValueChange={field.onChange}
                options={groupOptions}
              />
            </FormField>
          )}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField
          id="sup-code"
          label={t("items.fields.code")}
          description={t("items.fields.codeHint")}
          error={fieldErrorText(errors.supplier_item_code, t)}
        >
          <Input
            id="sup-code"
            dir="ltr"
            placeholder="OIL-1L-ZT"
            isInvalid={Boolean(errors.supplier_item_code)}
            {...form.register("supplier_item_code")}
          />
        </FormField>
        <FormField
          id="sup-min"
          label={t("items.fields.minQty")}
          error={fieldErrorText(errors.min_order_qty, t)}
        >
          <Input
            id="sup-min"
            inputMode="decimal"
            dir="ltr"
            isInvalid={Boolean(errors.min_order_qty)}
            {...form.register("min_order_qty")}
          />
        </FormField>
        <FormField
          id="sup-lead"
          label={t("items.fields.lead")}
          error={fieldErrorText(errors.lead_time_days, t)}
        >
          <Input
            id="sup-lead"
            inputMode="numeric"
            dir="ltr"
            isInvalid={Boolean(errors.lead_time_days)}
            {...form.register("lead_time_days")}
          />
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="sup-from"
          label={t("items.fields.validFrom")}
          error={fieldErrorText(errors.valid_from, t)}
        >
          <Input
            id="sup-from"
            type="date"
            isInvalid={Boolean(errors.valid_from)}
            {...form.register("valid_from")}
          />
        </FormField>
        <FormField
          id="sup-to"
          label={t("items.fields.validTo")}
          error={fieldErrorText(errors.valid_to, t)}
        >
          <Input
            id="sup-to"
            type="date"
            isInvalid={Boolean(errors.valid_to)}
            {...form.register("valid_to")}
          />
        </FormField>
      </div>

      <Controller
        control={form.control}
        name="is_preferred"
        render={({ field }) => (
          <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3">
            <span>
              <span className="block type-body-sm font-semibold text-fg">{t("items.fields.preferred")}</span>
              <span className="block type-caption text-fg-secondary">{t("items.preferredHint")}</span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          </label>
        )}
      />

      <FormField
        id="sup-notes"
        label={t("items.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Textarea
          id="sup-notes"
          rows={2}
          {...form.register("notes")}
        />
      </FormField>
    </FormSheet>
  );
}
