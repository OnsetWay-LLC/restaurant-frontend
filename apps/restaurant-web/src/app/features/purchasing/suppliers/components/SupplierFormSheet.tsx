import {
  useEffect,
  useMemo,
} from "react";

import {
  Info,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  buildSupplierPatch,
  NEW_SUPPLIER,
  supplierFormSchema,
  supplierToForm,
  toCreateSupplierRequest,
  type SupplierFormValues,
} from "../supplier-logic";

import {
  useCreateSupplier,
  useUpdateSupplier,
} from "../suppliers.queries";

import type {
  Supplier,
} from "../suppliers.types";

import {
  Controller,
} from "react-hook-form";

import {
  PhoneField,
} from "../../../../lib/phone-field";

/*
 * ==========================================
 * NEW / EDIT SUPPLIER
 * ==========================================
 *
 * Create: POST /purchasing/suppliers
 *   (pur.supplier.create)
 * Edit:   PATCH /purchasing/suppliers/:id
 *   (pur.supplier.update) — only what
 *   changed; an emptied field is cleared
 *
 * Only the name is required. The SUP-0001
 * number and the payables account are made
 * by the server; renaming the supplier
 * renames its account too.
 */
export function SupplierFormSheet({
  open,
  onOpenChange,
  supplier,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new supplier.
   */
  supplier: Supplier | null;

  onCreated?: (supplier: Supplier) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const isEdit =
    supplier !== null;

  const createSupplier =
    useCreateSupplier();

  const updateSupplier =
    useUpdateSupplier(
      supplier?.id ?? "",
    );

  const initial =
    useMemo<SupplierFormValues>(
      () =>
        supplier
          ? supplierToForm(supplier)
          : NEW_SUPPLIER,
      [supplier],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<SupplierFormValues>({
      schema:
        supplierFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        SUPPLIER_TAX_NO_DUPLICATE:
          "taxNo",
        INVALID_PHONE:
          "phone",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  useEffect(() => {
    if (open) {
      form.reset(initial);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, supplier?.id]);

  const onSubmit =
    submit(
      async (values) => {
        const name =
          values.name.trim();

        if (supplier) {
          const patch =
            buildSupplierPatch(
              supplier,
              values,
            );

          if (
            Object.keys(patch)
              .length > 0
          ) {
            await updateSupplier.mutateAsync(
              patch,
            );
          }

          toast.success(
            t("suppliers.form.saved", {
              name,
            }),
          );
        } else {
          const created =
            await createSupplier.mutateAsync(
              toCreateSupplierRequest(
                values,
              ),
            );

          toast.success(
            t("suppliers.form.created", {
              name,
            }),
          );

          onCreated?.(created);
        }

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("suppliers.form.editTitle", {
              name: supplier.name,
            })
          : t("suppliers.form.createTitle")
      }
      description={t(
        "suppliers.form.description",
      )}
      submitLabel={
        isEdit
          ? t("common.save")
          : t("suppliers.form.create")
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="supplier-name"
        label={t("suppliers.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="supplier-name"
          autoComplete="off"
          maxLength={200}
          placeholder={t(
            "suppliers.form.namePlaceholder",
          )}
          isInvalid={Boolean(
            errors.name,
          )}
          {...form.register("name")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="supplier-phone"
          label={t("suppliers.fields.phone")}
          error={fieldErrorText(
            errors.phone,
            t,
          )}
          className="sm:col-span-2"
        >
          <Controller
            control={form.control}
            name="phone"
            render={({ field }) => (
              <PhoneField
                id="supplier-phone"
                value={field.value}
                onChange={field.onChange}
                onBlur={field.onBlur}
                isInvalid={Boolean(
                  errors.phone,
                )}
              />
            )}
          />
        </FormField>

        <FormField
          id="supplier-email"
          label={t("suppliers.fields.email")}
          error={fieldErrorText(
            errors.email,
            t,
          )}
        >
          <Input
            id="supplier-email"
            type="email"
            dir="ltr"
            autoComplete="off"
            isInvalid={Boolean(
              errors.email,
            )}
            {...form.register("email")}
          />
        </FormField>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="supplier-tax"
          label={t("suppliers.fields.taxNo")}
          description={t(
            "suppliers.form.taxHint",
          )}
          error={fieldErrorText(
            errors.taxNo,
            t,
          )}
        >
          <Input
            id="supplier-tax"
            dir="ltr"
            autoComplete="off"
            maxLength={50}
            isInvalid={Boolean(
              errors.taxNo,
            )}
            {...form.register("taxNo")}
          />
        </FormField>

        <FormField
          id="supplier-terms"
          label={t("suppliers.fields.paymentTerms")}
          description={t(
            "suppliers.form.termsHint",
          )}
          error={fieldErrorText(
            errors.paymentTermsDays,
            t,
          )}
        >
          <Input
            id="supplier-terms"
            inputMode="numeric"
            dir="ltr"
            autoComplete="off"
            placeholder="0"
            className="tabular-nums"
            isInvalid={Boolean(
              errors.paymentTermsDays,
            )}
            {...form.register(
              "paymentTermsDays",
            )}
          />
        </FormField>
      </div>

      <FormField
        id="supplier-category"
        label={t("suppliers.fields.category")}
        error={fieldErrorText(
          errors.category,
          t,
        )}
      >
        <Input
          id="supplier-category"
          autoComplete="off"
          maxLength={50}
          placeholder={t(
            "suppliers.form.categoryPlaceholder",
          )}
          isInvalid={Boolean(
            errors.category,
          )}
          {...form.register("category")}
        />
      </FormField>

      {!isEdit && (
        <InfoBanner
          tone="info"
          icon={<Info />}
          title={t(
            "suppliers.form.accountTitle",
          )}
          description={t(
            "suppliers.form.accountDescription",
          )}
        />
      )}
    </FormSheet>
  );
}
