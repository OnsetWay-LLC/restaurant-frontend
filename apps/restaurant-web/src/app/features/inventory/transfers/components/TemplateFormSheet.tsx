import {
  useState,
} from "react";

import {
  PackagePlus,
  Plus,
  Send,
  Trash2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  FormField,
  IconButton,
  Input,
  SegmentedControl,
  Select,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  readQtyInput,
} from "../../inventory-format";

import {
  ItemPicker,
} from "../../items/components/ItemPicker";

import type {
  KnownItem,
} from "../../stock/stock.types";

import {
  useItemUnitOptions,
} from "../../uom/use-item-unit-options";

import {
  useInventoryLookups,
} from "../../use-inventory-lookups";

import {
  newTransferForm,
  newTransferLine,
  TEMPLATE_NAME_MAX,
  toTemplateRequest,
  TRANSFER_LINES_MAX,
  type TransferLineValues,
  transferIntentDefault,
  type TransferIntent,
} from "../transfer-logic";

import {
  useCreateTemplate,
} from "../transfers.queries";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

import {
  NoLinksBanner,
} from "../../supply-links/components/NoLinksBanner";

import {
  useTransferDestinations,
  useTransferSources,
} from "../../supply-links/link-pickers";

/*
 * ==========================================
 * NEW TRANSFER TEMPLATE
 * ==========================================
 *
 * POST /transfers/templates
 * (trf.transfer_template.create, v1.5 §4.10)
 *
 * A name, the two warehouses and the usual
 * lines (item, quantity, unit) — e.g. "Abdoun
 * daily supply". Later: "New from template"
 * makes a draft with all of it.
 *
 * Mounted per opening.
 */
export function TemplateFormSheet({
  onOpenChange,
}: {
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const lookups =
    useInventoryLookups();

  const save =
    useCreateTemplate();

  const [
    name,
    setName,
  ] =
    useState("");

  const [
    sourceId,
    setSourceId,
  ] =
    useState("");

  const [
    destinationId,
    setDestinationId,
  ] =
    useState("");

  const [
    lines,
    setLines,
  ] =
    useState<TransferLineValues[]>(
      () => [newTransferLine()],
    );

  const [
    picked,
    setPicked,
  ] =
    useState<Record<string, KnownItem>>({});

  const [
    showErrors,
    setShowErrors,
  ] =
    useState(false);

  const {
    alert,
    isSubmitting,
    submit,
  } =
    useSheetSubmit();

  const lineOk =
    (line: TransferLineValues) =>
      Boolean(line.itemId) &&
      Boolean(line.uomId) &&
      (readQtyInput(line.qty) ?? 0) > 0;

  /*
   * "To" follows the supply links of "From"
   * (after-test §D9).
   */
  /*
   * "Request" (for my warehouse): "To" first,
   * "From" from its links. "Send": "From"
   * first, "To" from its links.
   */
  const [
    chosenIntent,
    setChosenIntent,
  ] =
    useState<TransferIntent | null>(null);

  const requesting =
    (chosenIntent ??
      transferIntentDefault({
        editing: false,
        presetTo: "",
        warehouses: lookups.pickableWarehouses,
      })) === "request";

  const destinations =
    useTransferDestinations(
      requesting ? "" : sourceId,
      destinationId,
    );

  const sources =
    useTransferSources(
      requesting ? destinationId : "",
      sourceId,
    );

  const nameOf =
    (warehouseId: string) =>
      lookups.warehouseById.get(warehouseId)?.name ??
      sources.find(warehouseId)?.name ??
      destinations.find(warehouseId)?.name ??
      lookups.warehouseName(warehouseId);

  const valid =
    Boolean(name.trim()) &&
    Boolean(sourceId) &&
    Boolean(destinationId) &&
    sourceId !== destinationId &&
    !destinations.currentUnlinked &&
    !sources.currentUnlinked &&
    lines.length > 0 &&
    lines.every(lineOk);

  const dirty =
    Boolean(name) ||
    Boolean(sourceId) ||
    Boolean(destinationId) ||
    lines.some(
      (line) =>
        Boolean(line.itemId),
    );

  const options =
    (exclude: string) =>
      lookups.pickableWarehouses
        .filter(
          (warehouse) =>
            warehouse.id !== exclude,
        )
        .map(
          (warehouse) => ({
            value: warehouse.id,
            label: warehouse.name,
            description:
              lookups.branchName(
                warehouse.branchId,
              ),
          }),
        );

  const onSubmit =
    submit(
      async () => {
        if (!valid) {
          setShowErrors(true);

          return;
        }

        await save.mutateAsync(
          toTemplateRequest(
            name,
            newTransferForm({
              sourceWarehouseId: sourceId,
              destinationWarehouseId: destinationId,
              lines,
            }),
          ),
        );

        toast.success(
          t("transfers.templates.saved", {
            name: name.trim(),
          }),
        );

        onOpenChange(false);
      },
    );

  const setLine =
    (key: string, patch: Partial<TransferLineValues>) =>
      setLines((current) =>
        current.map((line) =>
          line.key === key
            ? { ...line, ...patch }
            : line,
        ),
      );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("transfers.templates.newTitle")}
      description={t(
        "transfers.templates.newDescription",
      )}
      submitLabel={t(
        "transfers.templates.saveConfirm",
      )}
      isSubmitting={isSubmitting}
      isDirty={dirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      <FormField
        id="tpl-name"
        label={t("transfers.templates.name")}
        required
        error={
          showErrors &&
          !name.trim()
            ? t("transfers.templates.nameRequired")
            : undefined
        }
      >
        <Input
          id="tpl-name"
          maxLength={TEMPLATE_NAME_MAX}
          value={name}
          placeholder={t(
            "transfers.templates.namePlaceholder",
          )}
          onChange={(event) =>
            setName(
              event.target.value,
            )
          }
        />
      </FormField>

      <SegmentedControl
        aria-label={t("transfers.form.intent.label")}
        dir={i18n.dir()}
        tone="primary"
        size="sm"
        className="w-full"
        value={requesting ? "request" : "send"}
        onValueChange={(next) => {
          setChosenIntent(next as TransferIntent);
          setSourceId("");
          setDestinationId("");
        }}
        options={[
          {
            value: "request",
            label: t("transfers.form.intent.request"),
            icon: <PackagePlus />,
          },
          {
            value: "send",
            label: t("transfers.form.intent.send"),
            icon: <Send />,
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <FormField
          id="tpl-source"
          label={t("transfers.fields.source")}
          required
          className={requesting ? "sm:order-2" : "sm:order-1"}
          error={
            showErrors &&
            !sourceId
              ? t("transfers.form.sourceRequired")
              : undefined
          }
        >
          <Combobox
            id="tpl-source"
            value={sourceId}
            onValueChange={(next) => {
              setSourceId(next);
              if (!requesting) {
                setDestinationId("");
              }
            }}
            disabled={requesting && !destinationId}
            selectedLabel={sourceId ? nameOf(sourceId) : undefined}
            isLoading={sources.isLoading}
            loadingLabel={t(
              "supplyLinks.picker.loading",
            )}
            options={
              requesting
                ? sources.options
                : options("")
            }
            placeholder={
              requesting && !destinationId
                ? t("transfers.form.intent.destinationFirst")
                : t("movements.form.warehousePlaceholder")
            }
            emptyLabel={t(
              "common.noMatches",
            )}
          />
        </FormField>
        <FormField
          id="tpl-destination"
          label={t("transfers.fields.destination")}
          required
          className={requesting ? "sm:order-1" : "sm:order-2"}
          error={
            showErrors &&
            !destinationId
              ? t("transfers.form.destinationRequired")
              : undefined
          }
        >
          <Combobox
            id="tpl-destination"
            value={destinationId}
            onValueChange={(next) => {
              setDestinationId(next);
              if (requesting) {
                setSourceId("");
              }
            }}
            disabled={!requesting && !sourceId}
            selectedLabel={destinationId ? nameOf(destinationId) : undefined}
            isLoading={destinations.isLoading}
            loadingLabel={t(
              "supplyLinks.picker.loading",
            )}
            options={
              requesting
                ? options("")
                : destinations.options
            }
            placeholder={
              !requesting && !sourceId
                ? t("supplyLinks.picker.sourceFirst")
                : t("movements.form.warehousePlaceholder")
            }
            emptyLabel={t(
              "common.noMatches",
            )}
          />
        </FormField>
      </div>

      {!requesting && destinations.isEmpty && (
        <NoLinksBanner
          title={t(
            "supplyLinks.picker.noTargets",
            {
              name: nameOf(sourceId),
            },
          )}
          description={t(
            "supplyLinks.picker.noTargetsHint",
          )}
        />
      )}

      {requesting && sources.isEmpty && (
        <NoLinksBanner
          title={t(
            "supplyLinks.picker.noSources",
            {
              name: nameOf(destinationId),
            },
          )}
          description={t(
            "supplyLinks.picker.noTargetsHint",
          )}
        />
      )}

      <section className="space-y-3">
        <h3 className="type-label text-fg">
          {t("transfers.form.lines", {
            count: lines.length,
          })}
        </h3>
        <ol className="space-y-2">
          {lines.map(
            (line, index) => (
              <TemplateLine
                key={line.key}
                index={index}
                line={line}
                picked={
                  picked[line.key] ??
                  null
                }
                invalid={
                  showErrors &&
                  !lineOk(line)
                }
                canRemove={
                  lines.length > 1
                }
                lookups={lookups}
                onPick={(item) => {
                  setPicked(
                    (current) => ({
                      ...current,
                      ...(item
                        ? { [line.key]: item }
                        : {}),
                    }),
                  );
                  setLine(
                    line.key,
                    {
                      itemId:
                        item?.id ?? "",
                      uomId:
                        item?.baseUomId ?? "",
                    },
                  );
                }}
                onChange={(patch) =>
                  setLine(
                    line.key,
                    patch,
                  )
                }
                onRemove={() =>
                  setLines(
                    (current) =>
                      current.filter(
                        (entry) =>
                          entry.key !==
                          line.key,
                      ),
                  )
                }
              />
            ),
          )}
        </ol>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={
            lines.length >=
            TRANSFER_LINES_MAX
          }
          onClick={() =>
            setLines(
              (current) => [
                ...current,
                newTransferLine(),
              ],
            )
          }
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("transfers.form.addLine")}
        </Button>
      </section>
    </FormSheet>
  );
}

function TemplateLine({
  index,
  line,
  picked,
  invalid,
  canRemove,
  lookups,
  onPick,
  onChange,
  onRemove,
}: {
  index: number;
  line: TransferLineValues;
  picked: KnownItem | null;
  invalid: boolean;
  canRemove: boolean;
  lookups: ReturnType<typeof useInventoryLookups>;
  onPick: (item: KnownItem | null) => void;
  onChange: (patch: Partial<TransferLineValues>) => void;
  onRemove: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const item =
    picked ??
    (line.itemId
      ? (lookups.itemById.get(
          line.itemId,
        ) ?? null)
      : null);

  const {
    options,
  } =
    useItemUnitOptions(
      item,
      lookups,
    );

  return (
    <li
      className={`grid gap-2 rounded-card border p-3 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,0.7fr)_minmax(0,1fr)_auto] sm:items-end ${
        invalid
          ? "border-danger/50 bg-danger/5"
          : "border-border"
      }`}
    >
      <FormField
        id={`tpl-line-${index}-item`}
        label={t("movements.form.item")}
        required
      >
        <ItemPicker
          id={`tpl-line-${index}-item`}
          value={line.itemId}
          selected={item}
          onSelect={onPick}
          isInvalid={
            invalid &&
            !line.itemId
          }
          placeholder={t(
            "movements.form.itemPlaceholder",
          )}
        />
      </FormField>
      <FormField
        id={`tpl-line-${index}-qty`}
        label={t("movements.form.qty")}
        required
      >
        <Input
          id={`tpl-line-${index}-qty`}
          inputMode="decimal"
          dir="ltr"
          placeholder="0"
          className="tabular-nums"
          isInvalid={
            invalid &&
            !((readQtyInput(line.qty) ?? 0) > 0)
          }
          value={line.qty}
          onChange={(event) =>
            onChange({
              qty: event.target.value,
            })
          }
        />
      </FormField>
      <FormField
        id={`tpl-line-${index}-unit`}
        label={t("movements.form.unit")}
        required
      >
        <Select
          aria-label={t(
            "movements.form.unit",
          )}
          dir={i18n.dir()}
          disabled={!item}
          value={
            line.uomId ||
            undefined
          }
          onValueChange={(next) => {
            if (next) {
              onChange({
                uomId: next,
              });
            }
          }}
          placeholder={t(
            "movements.form.unitPlaceholder",
          )}
          options={options}
        />
      </FormField>
      {canRemove ? (
        <IconButton
          variant="ghost"
          size="sm"
          icon={<Trash2 />}
          aria-label={t(
            "transfers.form.removeLine",
            {
              line: index + 1,
            },
          )}
          onClick={onRemove}
        />
      ) : (
        <span />
      )}
    </li>
  );
}
