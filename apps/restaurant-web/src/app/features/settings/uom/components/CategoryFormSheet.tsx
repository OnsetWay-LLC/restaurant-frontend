import {
  useEffect,
  useMemo,
} from "react";

import {
  Lock,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  SelectableCardGroup,
  toast,
} from "@onsetway/ui";

import {
  codeFromName,
} from "../../../../lib/random-code";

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
  categoryFormSchema,
  type CategoryFormValues,
} from "../../../inventory/uom/uom-logic";

import {
  useCreateCategory,
  useUpdateCategory,
} from "../../../inventory/uom/uom.queries";

import {
  UOM_DIMENSIONS,
  type UomCategory,
} from "../../../inventory/uom/uom.types";

import {
  DIMENSION_ICON,
} from "../uom-style";

/*
 * ==========================================
 * NEW / EDIT UNIT CATEGORY
 * ==========================================
 *
 * Create: POST /units-of-measure/categories
 *   (uom.category.create, §3.2) — name and
 *   kind (weight, volume…). The code is made
 *   here and never shown (retry on
 *   UOM_CATEGORY_CODE_DUPLICATE).
 * Edit:   PATCH …/categories/:id
 *   (uom.category.configure, §3.3) — name.
 *   The kind is fixed; system categories are
 *   read-only.
 */
export function CategoryFormSheet({
  open,
  onOpenChange,
  category,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new category.
   */
  category: UomCategory | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const isEdit =
    category !== null;

  const create =
    useCreateCategory();

  const update =
    useUpdateCategory(
      category?.id ?? "",
    );

  const initial =
    useMemo<CategoryFormValues>(
      () => ({
        name: category?.name ?? "",
        dimension:
          category?.dimension ??
          "count",
      }),
      [category],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<CategoryFormValues>({
      schema:
        categoryFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        CATEGORY_NAME_DUPLICATE:
          "name",
        INVALID_DIMENSION:
          "dimension",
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
  }, [open, category?.id]);

  const onSubmit =
    submit(
      async (values) => {
        const name =
          values.name.trim();

        if (category) {
          if (name !== category.name) {
            await update.mutateAsync({
              name,
            });
          }

          toast.success(
            t("categories.form.saved", {
              name,
            }),
          );
        } else {
          for (
            let attempt = 0;
            ;
            attempt += 1
          ) {
            try {
              await create.mutateAsync({
                code: codeFromName(
                  name,
                  {
                    prefix: "CAT",
                    attempt,
                  },
                ),
                name,
                dimension:
                  values.dimension,
              });

              break;
            } catch (error) {
              if (
                attempt < 2 &&
                toApiError(error).code ===
                  "UOM_CATEGORY_CODE_DUPLICATE"
              ) {
                continue;
              }

              throw error;
            }
          }

          toast.success(
            t("categories.form.created", {
              name,
            }),
          );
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
          ? t("categories.form.editTitle", {
              name: category.name,
            })
          : t("categories.form.createTitle")
      }
      description={
        isEdit
          ? undefined
          : t(
              "categories.form.createDescription",
            )
      }
      submitLabel={
        isEdit
          ? t("common.save")
          : t("categories.form.create")
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="category-name"
        label={t(
          "categories.fields.name",
        )}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="category-name"
          autoComplete="off"
          maxLength={100}
          placeholder={t(
            "categories.form.namePlaceholder",
          )}
          {...form.register("name")}
        />
      </FormField>

      {isEdit ? (
        <InfoBanner
          tone="neutral"
          icon={<Lock />}
          title={t(
            "categories.form.kindFixed",
            {
              kind: t(
                `dimensions.${category.dimension}`,
              ),
            },
          )}
        />
      ) : (
        <Controller
          control={form.control}
          name="dimension"
          render={({ field }) => (
            <div className="grid gap-2">
              <p className="type-label font-medium text-fg">
                {t(
                  "categories.fields.dimension",
                )}
              </p>
              <SelectableCardGroup
                aria-label={t(
                  "categories.fields.dimension",
                )}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={
                  field.onChange
                }
                className="grid gap-2 sm:grid-cols-2"
                options={UOM_DIMENSIONS.map(
                  (dimension) => {
                    const Icon =
                      DIMENSION_ICON[dimension];

                    return {
                      value: dimension,
                      title: (
                        <span className="inline-flex items-center gap-2">
                          <Icon
                            aria-hidden="true"
                            className="size-4 text-brand-primary"
                          />
                          {t(
                            `dimensions.${dimension}`,
                          )}
                        </span>
                      ),
                      description: t(
                        `dimensionHints.${dimension}`,
                      ),
                    };
                  },
                )}
              />
            </div>
          )}
        />
      )}
    </FormSheet>
  );
}
