import {
  useMemo,
  useState,
} from "react";

import {
  flushSync,
} from "react-dom";

import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  Info,
  Plus,
  Send,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  Combobox,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  fromUnits,
  sumUnits,
  toUnits,
  MONEY_SCALE,
  useMoney,
} from "../../../lib/money";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  PUR,
} from "../../purchasing/purchasing-permissions";

import {
  SupplierPicker,
} from "../../purchasing/suppliers/components/SupplierPicker";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  INV,
} from "../inventory-permissions";

import {
  sortLocations,
} from "../locations/locations-logic";

import {
  useLocations,
} from "../locations/locations.queries";

import type {
  KnownItem,
} from "../stock/stock.types";

import {
  useInventoryLookups,
} from "../use-inventory-lookups";

import {
  VoucherLineCard,
} from "./components/VoucherLineCard";

import {
  useVoucherTypeLabel,
} from "./use-voucher-type-label";

import {
  newLine,
  newVoucher,
  offeredVoucherTypes,
  sortVoucherTypes,
  toCreateVoucherRequest,
  toUpdateVoucherRequest,
  voucherErrorLine,
  voucherFormSchema,
  voucherLineRules,
  voucherToForm,
  VOUCHER_LINES_MAX,
  type VoucherFormValues,
} from "./voucher-logic";

import {
  useSaveVoucher,
  useVoucher,
  useVoucherAction,
  useVoucherTypes,
} from "./vouchers.queries";

import type {
  BaseEffect,
  Voucher,
  VoucherDirection,
} from "./vouchers.types";

import {
  NoLinksBanner,
} from "../supply-links/components/NoLinksBanner";

import {
  useSupplierWarehouses,
} from "../supply-links/link-pickers";

import {
  supplierAccessOf,
} from "../supply-links/supply-links-logic";

import {
  useSupplyLinks,
} from "../supply-links/supply-links.queries";

/*
 * ==========================================
 * NEW / EDIT VOUCHER
 * /inventory/vouchers/new?direction=in|out
 * /inventory/vouchers/:id/edit (drafts only)
 * ==========================================
 *
 * Inventory Completion v1.5 §5.7, §5.11
 *
 * Head:
 * - Type (GET /inventory/voucher-types
 *   ?direction=) — its effect decides the
 *   line fields (voucherLineRules)
 * - Warehouse (no system ones; frozen ones
 *   can't be picked)
 * - Supplier: purchase types only (required)
 * - Reference number (optional; automatic
 *   vouchers have none), note
 * Lines: 1–200 cards (VoucherLineCard).
 *
 * Buttons:
 * - Save draft → POST (new) / PATCH (lines
 *   replace all lines) → the voucher page.
 *   Nothing moves yet.
 * - Save & post (inv.voucher.post) → save,
 *   then POST …/actions/post: every line
 *   becomes a movement + an entry, all or
 *   nothing. A failed post keeps the saved
 *   draft here; the line the server names
 *   (line_no) turns red with the reason.
 */
export function VoucherFormPage() {
  const {
    voucherId,
  } =
    useParams();

  const [
    params,
  ] =
    useSearchParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const query =
    useVoucher(
      voucherId ?? null,
    );

  if (!voucherId) {
    const direction: VoucherDirection =
      params.get("direction") === "in"
        ? "in"
        : "out";

    return (
      <VoucherEditor
        key={direction}
        voucher={null}
        direction={direction}
      />
    );
  }

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-4"
      >
        <Skeleton className="h-16 rounded-card" />
        <Skeleton className="h-48 rounded-card" />
        <Skeleton className="h-64 rounded-card" />
      </div>
    );
  }

  if (query.isError || !query.data) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <ErrorState
          title={tCommon(
            "composite.errorTitle",
          )}
          description={tCommon(
            "composite.errorDescription",
          )}
          retryLabel={tCommon(
            "composite.retry",
          )}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </div>
    );
  }

  if (query.data.status !== "draft") {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <EmptyState
          icon={
            <Info
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t(
            "vouchers.form.notDraft",
          )}
          action={
            <Link
              to={`/inventory/vouchers/${query.data.id}`}
              className={buttonVariants({
                variant: "outline",
              })}
            >
              {t("vouchers.form.openVoucher")}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <VoucherEditor
      key={query.data.id}
      voucher={query.data}
      direction={query.data.direction}
    />
  );
}

function VoucherEditor({
  voucher,
  direction,
}: {
  voucher: Voucher | null;
  direction: VoucherDirection;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const navigate =
    useNavigate();

  const money =
    useMoney();

  const typeLabel =
    useVoucherTypeLabel();

  const lookups =
    useInventoryLookups();

  const canPost =
    useCan(INV.voucherPost);

  const canViewSuppliers =
    useCan(PUR.supplierView);

  /*
   * Once saved (create, then a failed post),
   * the next save updates that draft.
   */
  const [
    savedId,
    setSavedId,
  ] =
    useState<string | null>(
      voucher?.id ?? null,
    );

  const [
    leaving,
    setLeaving,
  ] =
    useState(false);

  const [
    lineError,
    setLineError,
  ] =
    useState<{
      key: string;
      message: string;
    } | null>(null);

  /*
   * Which button is saving (its spinner).
   */
  const [
    pending,
    setPending,
  ] =
    useState<"draft" | "post" | null>(null);

  const [
    picked,
    setPicked,
  ] =
    useState<Record<string, KnownItem>>(
      {},
    );

  const save =
    useSaveVoucher(
      savedId ?? undefined,
    );

  const post =
    useVoucherAction(
      savedId ?? "",
    );

  const typesQuery =
    useVoucherTypes({
      direction,
    });

  /*
   * No "purchase from a supplier" types: that
   * is a goods receipt now (a draft that has
   * one keeps it).
   */
  const types =
    useMemo(
      () =>
        sortVoucherTypes(
          offeredVoucherTypes(
            typesQuery.data ?? [],
            voucher?.typeId ?? "",
          ),
          locale,
        ),
      [typesQuery.data, locale, voucher?.typeId],
    );

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<VoucherFormValues>({
      schema:
        voucherFormSchema,
      defaultValues:
        voucher
          ? voucherToForm(voucher)
          : newVoucher(direction),
      fieldCodes: {
        VOUCHER_TYPE_NOT_FOUND:
          "voucherTypeId",
        VOUCHER_TYPE_INACTIVE:
          "voucherTypeId",
        VOUCHER_DIRECTION_MISMATCH:
          "voucherTypeId",
        /*
         * A purchase from a supplier goes
         * through Purchasing → Goods receipts.
         */
        USE_GOODS_RECEIPT:
          "voucherTypeId",
        WAREHOUSE_NOT_FOUND:
          "warehouseId",
        SYSTEM_WAREHOUSE_LOCKED:
          "warehouseId",
        SUPPLIER_REQUIRED:
          "supplierId",
        SUPPLIER_NOT_ALLOWED:
          "supplierId",
        SUPPLIER_NOT_FOUND:
          "supplierId",
        SUPPLIER_ARCHIVED:
          "supplierId",
        /*
         * After-test §D: the supplier may not
         * deliver to this warehouse.
         */
        SUPPLY_LINK_REQUIRED:
          "warehouseId",
        WAREHOUSE_ARCHIVED:
          "warehouseId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const lines =
    useFieldArray({
      control:
        form.control,
      name: "lines",
      keyName: "fieldKey",
    });

  const values =
    useWatch({
      control:
        form.control,
    }) as VoucherFormValues;

  const rules =
    voucherLineRules(
      direction,
      values.baseEffect as BaseEffect | "",
    );

  /*
   * A purchase: only the warehouses this
   * supplier may deliver to (after-test
   * §D9).
   */
  const purchaseSupplierId =
    rules.supplierRequired
      ? (values.supplierId ?? "")
      : "";

  const supplierWarehouses =
    useSupplierWarehouses(
      purchaseSupplierId,
      values.warehouseId ?? "",
    );

  /*
   * A purchase into a warehouse no supplier
   * may deliver to (e.g. a branch store in
   * automatic mode): say so, and offer a
   * transfer instead.
   */
  const warehouseSupplierLinks =
    useSupplyLinks(
      {
        warehouseId: values.warehouseId ?? "",
        sourceType: "supplier",
      },
      rules.supplierRequired &&
        Boolean(values.warehouseId),
    );

  const warehouseTakesNoSupplier =
    rules.supplierRequired &&
    Boolean(values.warehouseId) &&
    Boolean(warehouseSupplierLinks.data) &&
    supplierAccessOf(
      (warehouseSupplierLinks.data ?? []).filter(
        (link) =>
          link.target.id ===
          values.warehouseId,
      ),
    ) === "none";

  const shelvesQuery =
    useLocations(
      values.warehouseId ||
        null,
    );

  const shelves =
    useMemo(
      () =>
        sortLocations(
          (shelvesQuery.data ?? []).filter(
            (shelf) =>
              shelf.isActive,
          ),
          locale,
        ),
      [shelvesQuery.data, locale],
    );

  /*
   * Total of the lines that have a price
   * (stock in).
   */
  const total =
    useMemo(
      () => {
        if (rules.cost === "forbidden") {
          return null;
        }

        const parts =
          (values.lines ?? []).map(
            (line) => {
              const qty =
                toUnits(line.qty);

              const cost =
                toUnits(line.unitCost);

              return qty === null ||
                cost === null
                ? null
                : fromUnits(
                    (qty * cost) /
                      MONEY_SCALE,
                  );
            },
          );

        return parts.some(Boolean)
          ? fromUnits(
              sumUnits(parts),
            )
          : null;
      },
      [values.lines, rules.cost],
    );

  const leaveTo =
    (path: string) => {
      flushSync(() =>
        setLeaving(true),
      );
      navigate(path);
    };

  const run =
    (mode: "draft" | "post") =>
      submit(
        async (form_) => {
          setPending(mode);

          try {
            await saveVoucher(
              form_,
              mode,
            );
          } finally {
            setPending(null);
          }
        },
      );

  const onSaveDraft =
    run("draft");

  const onSaveAndPost =
    run("post");

  async function saveVoucher(
    form_: VoucherFormValues,
    mode: "draft" | "post",
  ) {
    setLineError(null);

    let id =
      savedId;

    try {
      const saved =
        await save.mutateAsync(
          id
            ? {
                update:
                  toUpdateVoucherRequest(
                    form_,
                  ),
              }
            : {
                create:
                  toCreateVoucherRequest(
                    form_,
                  ),
              },
        );

      id = saved.id;
      setSavedId(saved.id);
      form.reset(form_);

      if (mode === "draft") {
        toast.success(
          t("vouchers.form.savedDraft", {
            number: saved.number,
          }),
        );
        leaveTo(
          `/inventory/vouchers/${saved.id}`,
        );

        return;
      }

      const posted =
        await post.mutateAsync({
          action: "post",
          id: saved.id,
        });

      toast.success(
        t("vouchers.actions.post.success", {
          number: posted.number,
        }),
      );
      leaveTo(
        `/inventory/vouchers/${posted.id}`,
      );
    } catch (error) {
      const lineNo =
        voucherErrorLine(error);

      const line =
        lineNo
          ? form_.lines[lineNo - 1]
          : undefined;

      if (line) {
        const mapped =
          mapServerError(
            error,
          );

        setLineError({
          key: line.key,
          message: tErrors(
            mapped.alert?.messageKey ??
              mapped.field?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        });
      }

      if (id && mode === "post") {
        toast.info(
          t("vouchers.form.savedNotPosted"),
        );
      }

      throw error;
    }
  }

  const title =
    voucher
      ? t("vouchers.form.editTitle", {
          number: voucher.number,
        })
      : t(
          `vouchers.form.newTitle.${direction}`,
        );

  return (
    <form
      noValidate
      onSubmit={onSaveDraft}
      className="space-y-5"
    >
      <LeavePageGuard
        when={
          isDirty &&
          !leaving
        }
      />

      <Link
        to={
          savedId
            ? `/inventory/vouchers/${savedId}`
            : "/inventory/vouchers"
        }
        className="inline-flex items-center gap-1.5 type-body-sm text-fg-secondary hover:text-brand-primary"
      >
        <ArrowRight
          aria-hidden="true"
          className="size-4 ltr:rotate-180"
        />
        {t("vouchers.form.back")}
      </Link>

      <PageHeader
        title={
          <span className="inline-flex items-center gap-2">
            {direction === "in" ? (
              <ArrowDownToLine
                aria-hidden="true"
                className="size-6 text-success"
              />
            ) : (
              <ArrowUpFromLine
                aria-hidden="true"
                className="size-6 text-warning"
              />
            )}
            {title}
          </span>
        }
        description={t(
          `vouchers.form.description.${direction}`,
        )}
      />

      <FormAlertBox alert={alert} />

      {/* Head */}
      <section className="grid gap-4 rounded-card border border-border bg-surface p-4 shadow-xs sm:grid-cols-2 sm:p-5 dark:shadow-none">
        <Controller
          control={form.control}
          name="voucherTypeId"
          render={({ field }) => (
            <FormField
              id="voucher-type"
              label={t("vouchers.fields.type")}
              required
              error={fieldErrorText(
                errors.voucherTypeId,
                t,
              )}
            >
              <Select
                aria-label={t(
                  "vouchers.fields.type",
                )}
                dir={i18n.dir()}
                value={
                  field.value ||
                  undefined
                }
                onValueChange={(next) => {
                  if (!next) {
                    return;
                  }

                  const type =
                    types.find(
                      (entry) =>
                        entry.id === next,
                    );

                  field.onChange(next);
                  form.setValue(
                    "baseEffect",
                    type?.baseEffect ?? "",
                  );
                }}
                placeholder={t(
                  "vouchers.form.pickType",
                )}
                isInvalid={Boolean(
                  errors.voucherTypeId,
                )}
                options={types.map(
                  (type) => ({
                    value: type.id,
                    label: typeLabel(type),
                  }),
                )}
              />
            </FormField>
          )}
        />

        <Controller
          control={form.control}
          name="warehouseId"
          render={({ field }) => (
            <FormField
              description={
                supplierWarehouses.currentUnlinked
                  ? t("supplyLinks.picker.supplierNotLinked")
                  : undefined
              }
              id="voucher-warehouse"
              label={t("vouchers.fields.warehouse")}
              required
              error={fieldErrorText(
                errors.warehouseId,
                t,
              )}
            >
              <Combobox
                id="voucher-warehouse"
                value={field.value}
                onValueChange={(next) => {
                  field.onChange(next);
                  (values.lines ?? []).forEach(
                    (_, index) => {
                      form.setValue(
                        `lines.${index}.locationId`,
                        "",
                      );
                      form.setValue(
                        `lines.${index}.batchId`,
                        "",
                      );
                    },
                  );
                }}
                onBlur={field.onBlur}
                isInvalid={Boolean(
                  errors.warehouseId,
                )}
                options={
                  purchaseSupplierId
                    ? supplierWarehouses.options
                    : lookups.pickableWarehouses.map(
                  (warehouse) => ({
                    value: warehouse.id,
                    label:
                      warehouse.status ===
                      "frozen"
                        ? t(
                            "movements.form.frozenOption",
                            {
                              name: warehouse.name,
                            },
                          )
                        : warehouse.name,
                    description:
                      lookups.branchName(
                        warehouse.branchId,
                      ),
                    disabled:
                      warehouse.status ===
                      "frozen",
                  }),
                )}
                isLoading={
                  supplierWarehouses.isLoading
                }
                loadingLabel={t(
                  "supplyLinks.picker.loading",
                )}
                placeholder={t(
                  "movements.form.warehousePlaceholder",
                )}
                emptyLabel={t(
                  "common.noMatches",
                )}
              />
            </FormField>
          )}
        />

        {values.baseEffect && (
          <p className="flex items-start gap-2 rounded-input border border-brand-primary/25 bg-brand-soft px-3 py-2 type-body-sm text-fg sm:col-span-2">
            <Info
              aria-hidden="true"
              className="mt-0.5 size-4 shrink-0 text-brand-primary"
            />
            {t(
              `vouchers.effects.${direction}.${values.baseEffect}.description`,
            )}
          </p>
        )}

        {warehouseTakesNoSupplier && (
          <div className="sm:col-span-2">
            <InfoBanner
              tone="warning"
              icon={<ArrowLeftRight />}
              title={t(
                "movements.form.source.noSupplierLinks",
                {
                  name: lookups.warehouseName(
                    values.warehouseId ?? "",
                  ),
                },
              )}
              action={
                <Link
                  to={`/inventory/transfers/new?to=${values.warehouseId}`}
                  className="whitespace-nowrap type-body-sm font-semibold text-brand-primary hover:underline"
                >
                  {t(
                    "movements.form.source.requestTransfer",
                  )}
                </Link>
              }
            />
          </div>
        )}

        {supplierWarehouses.isEmpty && (
          <div className="sm:col-span-2">
            <NoLinksBanner
              title={t(
                "supplyLinks.picker.noSupplierTargets",
              )}
              description={t(
                "supplyLinks.picker.noSupplierTargetsHint",
              )}
            />
          </div>
        )}

        {rules.supplierRequired && (
          <Controller
            control={form.control}
            name="supplierId"
            render={({ field }) => (
              <FormField
                id="voucher-supplier"
                label={t("vouchers.fields.supplier")}
                required
                error={fieldErrorText(
                  errors.supplierId,
                  t,
                )}
                className="sm:col-span-2"
              >
                {canViewSuppliers ? (
                  <SupplierPicker
                    id="voucher-supplier"
                    value={field.value}
                    onChange={field.onChange}
                    onBlur={field.onBlur}
                    isInvalid={Boolean(
                      errors.supplierId,
                    )}
                  />
                ) : (
                  <InfoBanner
                    tone="warning"
                    icon={<Info />}
                    title={t(
                      "vouchers.form.noSupplierAccess",
                    )}
                  />
                )}
              </FormField>
            )}
          />
        )}

        <FormField
          id="voucher-reference"
          label={t("vouchers.fields.reference")}
          description={t(
            "vouchers.form.referenceHint",
          )}
          error={fieldErrorText(
            errors.referenceNo,
            t,
          )}
        >
          <Input
            id="voucher-reference"
            dir="ltr"
            autoComplete="off"
            maxLength={100}
            placeholder={t("common.optional")}
            {...form.register(
              "referenceNo",
            )}
          />
        </FormField>

        <FormField
          id="voucher-notes"
          label={t("vouchers.fields.notes")}
          error={fieldErrorText(
            errors.notes,
            t,
          )}
        >
          <Textarea
            id="voucher-notes"
            rows={1}
            maxLength={500}
            {...form.register(
              "notes",
            )}
          />
        </FormField>
      </section>

      {/* Lines */}
      <section
        aria-labelledby="voucher-lines"
        className="space-y-3"
      >
        <div className="flex items-center justify-between gap-3">
          <h2
            id="voucher-lines"
            className="type-body font-semibold text-fg"
          >
            {t("vouchers.form.lines", {
              count: lines.fields.length,
            })}
          </h2>
          {total && (
            <p className="type-body-sm text-fg-secondary">
              {t("vouchers.form.total")}{" "}
              <span className="font-bold tabular-nums text-fg">
                {money.format(total)}
              </span>{" "}
              {money.currency}
            </p>
          )}
        </div>

        {!values.voucherTypeId ||
        !values.warehouseId ? (
          <InfoBanner
            tone="info"
            icon={<Info />}
            title={t(
              "vouchers.form.pickHeadFirst",
            )}
          />
        ) : null}

        {errors.lines?.message && (
          <p className="type-body-sm text-danger">
            {t(errors.lines.message)}
          </p>
        )}

        <ol className="space-y-3">
          {lines.fields.map(
            (line, index) => (
              <VoucherLineCard
                key={line.fieldKey}
                form={form}
                index={index}
                rules={rules}
                warehouseId={
                  values.warehouseId
                }
                shelves={shelves}
                picked={
                  picked[line.key] ??
                  null
                }
                onPick={(item) =>
                  setPicked(
                    (current) => {
                      const next = {
                        ...current,
                      };

                      if (item) {
                        next[line.key] = item;
                      } else {
                        delete next[line.key];
                      }

                      return next;
                    },
                  )
                }
                onRemove={() =>
                  lines.remove(index)
                }
                canRemove={
                  lines.fields.length > 1
                }
                serverError={
                  lineError?.key ===
                  line.key
                    ? lineError.message
                    : null
                }
                lookups={lookups}
              />
            ),
          )}
        </ol>

        <Button
          type="button"
          variant="outline"
          disabled={
            lines.fields.length >=
            VOUCHER_LINES_MAX
          }
          onClick={() =>
            lines.append(
              newLine(),
            )
          }
        >
          <Plus
            aria-hidden="true"
            className="size-4"
          />
          {t("vouchers.form.addLine")}
        </Button>
      </section>

      {/* Actions */}
      <div className="sticky bottom-0 z-20 rounded-card border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur dark:shadow-none">
        <div className="flex flex-wrap items-center justify-end gap-2">
          <p className="me-auto hidden type-caption text-fg-muted sm:block">
            {t("vouchers.form.draftHint")}
          </p>
          <Button
            type="submit"
            variant="outline"
            isLoading={
              pending === "draft"
            }
            disabled={isSubmitting}
          >
            {t("vouchers.form.saveDraft")}
          </Button>
          {canPost && (
            <Button
              type="button"
              isLoading={
                pending === "post"
              }
              disabled={isSubmitting}
              onClick={() => {
                void onSaveAndPost();
              }}
            >
              <Send
                aria-hidden="true"
                className="size-4"
              />
              {t("vouchers.form.saveAndPost")}
            </Button>
          )}
        </div>
      </div>
    </form>
  );
}
