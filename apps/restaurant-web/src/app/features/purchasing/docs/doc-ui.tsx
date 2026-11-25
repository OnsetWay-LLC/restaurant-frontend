import {
  useState,
} from "react";

import {
  Controller,
  useFieldArray,
  type UseFormReturn,
} from "react-hook-form";

import {
  History,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  fieldErrorText,
} from "@onsetway/app-kit";

import {
  formatDateTime,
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
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  ACC,
} from "../../accounting/accounting-permissions";

import {
  ItemPicker,
} from "../../inventory/items/components/ItemPicker";

import {
  UnitPicker,
} from "../../inventory/uom/components/UnitPicker";

import {
  useWarehouses,
} from "../../inventory/warehouses/warehouses.queries";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  usePurErrorToast,
} from "../gaps/gaps-ui";

import {
  emptyLine,
  eventKey,
  reasonValid,
  REASON_MAX,
  STATUS_TONE,
  type DocEvent,
  type LineValues,
} from "./doc-common";

/*
 * ==========================================
 * PURCHASING DOCUMENTS — SHARED PIECES
 * ==========================================
 */
export function DocStatusBadge({
  status,
}: {
  status: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return <Badge variant={STATUS_TONE[status] ?? "neutral"}>{t(`docs.status.${status}`)}</Badge>;
}

export function StatusFilter({
  statuses,
  value,
  onChange,
}: {
  statuses: readonly string[];
  value: string | null | undefined;
  onChange: (value: string | null) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  return (
    <div className="sm:w-56">
      <Select
        aria-label={t("docs.statusFilter")}
        dir={i18n.dir()}
        value={value ?? "all"}
        onValueChange={(next) => onChange(next === "all" ? null : next)}
        options={[{ value: "all", label: t("docs.allStatuses") }, ...statuses.map((status) => ({ value: status, label: t(`docs.status.${status}`) }))]}
      />
    </div>
  );
}

export function EventsList({
  events,
}: {
  events: readonly DocEvent[] | undefined;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  if (!events?.length) {
    return (
      <EmptyState
        icon={
          <History
            aria-hidden="true"
            className="size-6"
          />
        }
        title={t("docs.noEvents")}
      />
    );
  }

  return (
    <ol className="space-y-3">
      {events.map((event) => (
        <li
          key={event.id}
          className="rounded-card border border-border bg-surface p-3"
        >
          <p className="type-body-sm font-semibold text-fg">{t(`docs.events.${eventKey(event.event)}`)}</p>
          <p className="type-caption text-fg-muted">
            {event.actor_name ? (
              <>
                <bdi>{event.actor_name}</bdi>
                {" · "}
              </>
            ) : null}
            {formatDateTime(event.created_at, locale)}
          </p>
          {event.note && <p className="mt-1 type-body-sm text-fg-secondary">{event.note}</p>}
        </li>
      ))}
    </ol>
  );
}

/*
 * Cancel / close / revise: the server wants a
 * reason of 3 to 500 letters (§0.9).
 */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  destructive = true,
  minLength,
  onOpenChange,
  onConfirm,
  successMessage,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  minLength?: number;
  onOpenChange: (open: boolean) => void;
  onConfirm: (reason: string) => Promise<unknown>;
  successMessage: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const showError =
    usePurErrorToast();

  const [
    reason,
    setReason,
  ] =
    useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      cancelLabel={t("common.cancel")}
      confirmLabel={confirmLabel}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={destructive ? "destructive" : "primary"}
      confirmDisabled={!reasonValid(reason, minLength)}
      onConfirm={async () => {
        await onConfirm(reason.trim());
        toast.success(successMessage);
      }}
      onConfirmError={showError}
    >
      <FormField
        id="doc-reason"
        label={t("docs.reason")}
        description={t(minLength === 5 ? "docs.reasonHintLong" : "docs.reasonHint")}
        required
      >
        <Textarea
          id="doc-reason"
          rows={3}
          maxLength={REASON_MAX}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}

export function WarehouseSelect({
  value,
  onChange,
  isInvalid,
  allowEmpty,
}: {
  value: string;
  onChange: (value: string) => void;
  isInvalid?: boolean;
  allowEmpty?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const warehouses =
    useWarehouses();

  const options =
    (warehouses.data ?? [])
      .filter((warehouse) => warehouse.status === "active" || warehouse.id === value)
      .map((warehouse) => ({ value: warehouse.id, label: warehouse.name }));

  return (
    <Select
      aria-label={t("docs.fields.warehouse")}
      dir={i18n.dir()}
      value={value || (allowEmpty ? "none" : "")}
      placeholder={t("docs.pickWarehouse")}
      isInvalid={isInvalid}
      onValueChange={(next) => onChange(next === "none" ? "" : next)}
      options={allowEmpty ? [{ value: "none", label: allowEmpty }, ...options] : options}
    />
  );
}

type WithLines = { lines: LineValues[] };

/*
 * The lines of a document. `priced` adds the
 * unit price and tax group (orders);
 * `onItemChosen` lets the order fill them from
 * the agreed price.
 */
export function DocLinesEditor({
  form,
  priced = false,
  onLineChanged,
}: {
  form: UseFormReturn<WithLines>;
  priced?: boolean;
  onLineChanged?: (index: number) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const groups =
    useTaxGroups(priced);

  const {
    fields,
    append,
    remove,
  } =
    useFieldArray({ control: form.control, name: "lines", keyName: "fieldId" });

  const errors =
    form.formState.errors.lines;

  const rootError =
    errors?.message ?? errors?.root?.message;

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="type-body font-semibold text-fg">{t("docs.lines")}</h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append(emptyLine())}
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("docs.addLine")}
        </Button>
      </div>

      {rootError && <p className="type-caption text-danger">{t(rootError)}</p>}

      {fields.map((field, index) => {
        const lineErrors = errors?.[index];

        return (
          <div
            key={field.fieldId}
            className="space-y-3 rounded-card border border-border p-3"
          >
            <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-start">
              <Controller
                control={form.control}
                name={`lines.${index}.item_id`}
                render={({ field: item }) => (
                  <FormField
                    id={`line-item-${index}`}
                    label={t("docs.fields.item")}
                    required
                    error={fieldErrorText(lineErrors?.item_id, t)}
                  >
                    <ItemPicker
                      id={`line-item-${index}`}
                      value={item.value}
                      selected={item.value ? { id: item.value, name: form.getValues(`lines.${index}.item_name`), sku: null, baseUomId: form.getValues(`lines.${index}.uom_id`) } : null}
                      placeholder={t("docs.pickItem")}
                      isInvalid={Boolean(lineErrors?.item_id)}
                      onSelect={(picked) => {
                        form.setValue(`lines.${index}.item_name`, picked?.name ?? "");
                        form.setValue(`lines.${index}.uom_id`, picked?.baseUomId ?? "", { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
                        item.onChange(picked?.id ?? "");
                        onLineChanged?.(index);
                      }}
                    />
                  </FormField>
                )}
              />
              <Controller
                control={form.control}
                name={`lines.${index}.uom_id`}
                render={({ field: unit }) => (
                  <FormField
                    id={`line-unit-${index}`}
                    label={t("docs.fields.unit")}
                    required
                    error={fieldErrorText(lineErrors?.uom_id, t)}
                  >
                    <UnitPicker
                      id={`line-unit-${index}`}
                      value={unit.value}
                      placeholder={t("docs.pickUnit")}
                      isInvalid={Boolean(lineErrors?.uom_id)}
                      onChange={(next) => {
                        unit.onChange(next);
                        onLineChanged?.(index);
                      }}
                    />
                  </FormField>
                )}
              />
              <FormField
                id={`line-qty-${index}`}
                label={t("docs.fields.qty")}
                required
                error={fieldErrorText(lineErrors?.qty, t)}
              >
                <Input
                  id={`line-qty-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  isInvalid={Boolean(lineErrors?.qty)}
                  {...form.register(`lines.${index}.qty`, { onBlur: () => onLineChanged?.(index) })}
                />
              </FormField>
              <div className="sm:pt-7">
                <IconButton
                  type="button"
                  variant="ghost"
                  aria-label={t("docs.removeLine", { number: index + 1 })}
                  icon={<Trash2 />}
                  disabled={fields.length === 1}
                  onClick={() => remove(index)}
                />
              </div>
            </div>

            {priced && (
              <div className="grid gap-3 sm:grid-cols-2">
                <FormField
                  id={`line-price-${index}`}
                  label={t("docs.fields.unitPrice")}
                  description={t("docs.priceHint")}
                  error={fieldErrorText(lineErrors?.unit_price, t)}
                >
                  <Input
                    id={`line-price-${index}`}
                    inputMode="decimal"
                    dir="ltr"
                    isInvalid={Boolean(lineErrors?.unit_price)}
                    {...form.register(`lines.${index}.unit_price`)}
                  />
                </FormField>
                <Controller
                  control={form.control}
                  name={`lines.${index}.tax_group_code`}
                  render={({ field: tax }) => (
                    <FormField
                      id={`line-tax-${index}`}
                      label={t("docs.fields.taxGroup")}
                      description={t("docs.taxHint")}
                    >
                      <Select
                        aria-label={t("docs.fields.taxGroup")}
                        dir={i18n.dir()}
                        value={tax.value}
                        placeholder={t("docs.pickTax")}
                        onValueChange={tax.onChange}
                        options={(groups.data ?? []).filter((group) => group.isActive || group.code === tax.value).map((group) => ({ value: group.code, label: group.name }))}
                      />
                    </FormField>
                  )}
                />
              </div>
            )}
          </div>
        );
      })}
    </section>
  );
}

/*
 * The journal entries a document made (and
 * their reversals), by number — never the
 * id. A link to the entry screen with
 * acc.journal-entry.view, plain text
 * without it.
 */
export function EntryLinks({
  label,
  entries,
}: {
  label: string;
  entries: readonly { id: string; entry_number: string; status?: string | null }[];
}) {
  const canOpen =
    useCan(ACC.entryView);

  if (!entries.length) return null;

  return (
    <div className="rounded-card border border-border bg-surface p-3">
      <dt className="type-caption text-fg-muted">{label}</dt>
      <dd className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 type-body-sm font-medium text-fg">
        {entries.map((entry) => (
          <span
            key={entry.id}
            className="inline-flex items-center gap-1.5"
          >
            {canOpen ? (
              <Link
                dir="ltr"
                to={`/accounting/journal-entries/${entry.id}`}
                className="text-brand-primary underline-offset-4 hover:underline"
              >
                {entry.entry_number}
              </Link>
            ) : (
              <span dir="ltr">{entry.entry_number}</span>
            )}
            {entry.status && entry.status !== "posted" && STATUS_TONE[entry.status] && <DocStatusBadge status={entry.status} />}
          </span>
        ))}
      </dd>
    </div>
  );
}
