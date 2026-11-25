import {
  useState,
} from "react";

import {
  Barcode,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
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
  Skeleton,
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
  FormSheet,
} from "../../../templates/FormSheet";

import {
  UnitPicker,
} from "../../inventory/uom/components/UnitPicker";

import {
  PUR,
} from "../purchasing-permissions";

import {
  BARCODE_TYPES,
  barcodeBody,
  barcodeProblem,
  hasChecksum,
  useAddBarcode,
  useDeleteBarcode,
  useItemBarcodes,
  useSupplierItemBarcodes,
  type BarcodeValues,
  type PurBarcode,
} from "./pur-barcodes";

import {
  useInventoryLookups,
} from "../../inventory/use-inventory-lookups";

/*
 * ==========================================
 * PURCHASING BARCODES — list / add / delete (X4 §2)
 * ==========================================
 *
 * The same panel serves an inventory item (the
 * unit is chosen) and a supplier's item (its
 * unit is fixed by the agreement). Seen with
 * pur.barcode.scan; changed with
 * pur.barcode.manage.
 */
type Scope =
  | { kind: "item"; itemId: string }
  | { kind: "supplier-item"; supplierId: string; supplierItemId: string };

export function PurchaseBarcodesPanel({
  scope,
}: {
  scope: Scope;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const canManage =
    useCan(PUR.barcodeManage);

  /*
   * Older replies send uom_id without
   * uom_code: show the unit's name then.
   */
  const lookups =
    useInventoryLookups({ withItems: false });

  const itemList =
    useItemBarcodes(scope.kind === "item" ? scope.itemId : "", scope.kind === "item");

  const supplierList =
    useSupplierItemBarcodes(scope.kind === "supplier-item" ? scope.supplierId : "", scope.kind === "supplier-item" ? scope.supplierItemId : "", scope.kind === "supplier-item");

  const list =
    scope.kind === "item" ? itemList : supplierList;

  const remove =
    useDeleteBarcode();

  const showError =
    useErrorToast();

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const [
    removing,
    setRemoving,
  ] =
    useState<PurBarcode | null>(null);

  const path =
    scope.kind === "item" ? `/purchasing/items/${scope.itemId}/barcodes` : `/purchasing/suppliers/${scope.supplierId}/items/${scope.supplierItemId}/barcodes`;

  if (list.isPending) return <Skeleton className="h-32 rounded-card" />;

  if (list.isError) {
    return (
      <QueryErrorState
        error={list.error}
        onRetry={() => {
          void list.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">{t("barcodes.hint")}</p>
        {canManage && (
          <Button
            variant="outline"
            onClick={() => setAdding(true)}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("barcodes.add")}
          </Button>
        )}
      </div>

      {list.data.length === 0 ? (
        <EmptyState
          icon={
            <Barcode
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("barcodes.empty")}
          description={t("barcodes.emptyHint")}
        />
      ) : (
        <div className="overflow-x-auto rounded-card border border-border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("barcodes.code")}</TableHead>
                <TableHead>{t("barcodes.type")}</TableHead>
                <TableHead>{t("docs.fields.unit")}</TableHead>
                {scope.kind === "item" && <TableHead>{t("docs.fields.supplier")}</TableHead>}
                {canManage && <TableHead className="w-16"><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {list.data.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        dir="ltr"
                        className="font-medium tabular-nums text-fg"
                      >
                        {row.barcode}
                      </span>
                      {row.is_primary && <Badge variant="primary">{t("barcodes.primary")}</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>{t(`barcodes.types.${row.barcode_type}`)}</TableCell>
                  <TableCell>{row.uom_code ? <bdi dir="ltr">{row.uom_code}</bdi> : (lookups.unitOf(row.uom_id)?.name ?? "—")}</TableCell>
                  {scope.kind === "item" && <TableCell><bdi>{row.supplier_name ?? t("barcodes.anySupplier")}</bdi></TableCell>}
                  {canManage && (
                    <TableCell>
                      <div className="flex justify-end">
                        <IconButton
                          variant="ghost"
                          aria-label={t("barcodes.remove", { code: row.barcode })}
                          onClick={() => setRemoving(row)}
                          icon={<Trash2 />}
                        />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {adding && (
        <BarcodeSheet
          path={path}
          needsUnit={scope.kind === "item"}
          onClose={() => setAdding(false)}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={t("barcodes.removeTitle", { code: removing.barcode })}
          description={t("barcodes.removeDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("barcodes.removeConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("barcodes.removed", { code: removing.barcode }));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function BarcodeSheet({
  path,
  needsUnit,
  onClose,
}: {
  path: string;
  needsUnit: boolean;
  onClose: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const add =
    useAddBarcode(path);

  const showError =
    useErrorToast();

  const [
    values,
    setValues,
  ] =
    useState<BarcodeValues>({ barcode: "", barcode_type: "ean13", uom_id: "", is_primary: false, validate_checksum: true });

  const set =
    (patch: Partial<BarcodeValues>) => setValues((current) => ({ ...current, ...patch }));

  const problem =
    barcodeProblem(values, needsUnit);

  const typed =
    values.barcode.trim().length > 0;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("barcodes.add")}
      description={t("barcodes.formDescription")}
      submitLabel={t("common.save")}
      submitDisabled={Boolean(problem)}
      isSubmitting={add.isPending}
      isDirty={typed}
      onSubmit={async () => {
        const body = barcodeBody(values, needsUnit);

        if (!body) return;

        try {
          await add.mutateAsync(body);
          toast.success(t("barcodes.added", { code: values.barcode.trim() }));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="pur-barcode"
        label={t("barcodes.code")}
        description={t("barcodes.codeHint")}
        error={typed && problem === "shape" ? t("barcodes.errors.shape") : typed && problem === "checksum" ? t("barcodes.errors.checksum") : undefined}
        required
      >
        <Input
          id="pur-barcode"
          dir="ltr"
          maxLength={60}
          autoComplete="off"
          value={values.barcode}
          isInvalid={typed && (problem === "shape" || problem === "checksum")}
          onChange={(event) => set({ barcode: event.target.value })}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="pur-barcode-type"
          label={t("barcodes.type")}
        >
          <Select
            aria-label={t("barcodes.type")}
            dir={i18n.dir()}
            value={values.barcode_type}
            onValueChange={(barcode_type) => set({ barcode_type: barcode_type as BarcodeValues["barcode_type"] })}
            options={BARCODE_TYPES.map((type) => ({ value: type, label: t(`barcodes.types.${type}`) }))}
          />
        </FormField>
        {needsUnit && (
          <FormField
            id="pur-barcode-unit"
            label={t("docs.fields.unit")}
            description={t("barcodes.unitHint")}
            required
          >
            <UnitPicker
              id="pur-barcode-unit"
              value={values.uom_id}
              placeholder={t("docs.pickUnit")}
              onChange={(uom_id) => set({ uom_id })}
            />
          </FormField>
        )}
      </div>
      <label className="flex items-center justify-between gap-3 rounded-input border border-border p-3">
        <span className="type-body-sm text-fg">{t("barcodes.primaryField")}</span>
        <Switch
          checked={values.is_primary}
          onCheckedChange={(is_primary) => set({ is_primary })}
        />
      </label>
      {hasChecksum(values.barcode_type) && (
        <label className="flex items-center justify-between gap-3 rounded-input border border-border p-3">
          <span>
            <span className="block type-body-sm text-fg">{t("barcodes.checkDigit")}</span>
            <span className="block type-caption text-fg-secondary">{t("barcodes.checkDigitHint")}</span>
          </span>
          <Switch
            checked={values.validate_checksum}
            onCheckedChange={(validate_checksum) => set({ validate_checksum })}
          />
        </label>
      )}
    </FormSheet>
  );
}
