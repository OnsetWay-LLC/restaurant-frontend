import {
  useEffect,
  useMemo,
} from "react";

import {
  Building2,
  MapPin,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  canAtTenant,
  useAccessProfile,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
  InfoBanner,
  Input,
  SelectableCardGroup,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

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
  STORAGE_KIND_ICON,
} from "../../components/inventory-style";

import {
  INV,
} from "../../inventory-permissions";

import {
  buildWarehousePatch,
  pickableStorageKind,
  generateWarehouseCode,
  relocationCandidates,
  isWarehouseNameTaken,
  NEW_WAREHOUSE,
  toCreateWarehouseRequest,
  warehouseFormSchema,
  type WarehouseFormValues,
} from "../warehouse-logic";

import {
  useCreateWarehouse,
  useUpdateWarehouse,
} from "../warehouses.queries";

import {
  STORAGE_KINDS,
  type Warehouse,
} from "../warehouses.types";

/*
 * ==========================================
 * NEW / EDIT WAREHOUSE
 * ==========================================
 *
 * Create: POST /inventory/warehouses
 *   (inv.warehouse.create, §2)
 * Edit:   PATCH /inventory/warehouses/:id
 *   (inv.warehouse.update, §5) — name only
 *
 * - people name the warehouse and pick where
 *   it belongs; the unique code the contract
 *   needs is made here and never shown
 *   (retry with a random tail when taken)
 * - "Restaurant-wide" (parent): no branch —
 *   only for whole-restaurant access (the
 *   parent warehouse is tenant-only, stock
 *   contract §0.1)
 * - "Branch warehouse" (child): a branch is
 *   required
 * - costing method isn't sent: the server
 *   uses weighted average (§2)
 * - type and branch can't change after
 *   creation (not in the PATCH contract)
 * - storage kind (v1.5 §1.1): general, cold
 *   room, freezer, kitchen prep — can change
 *   later
 * - "When archived, move the stock to"
 *   (weekly edits v2 §1): optional; without it
 *   a warehouse that still has stock can't be
 *   archived
 */
export function WarehouseFormSheet({
  open,
  onOpenChange,
  warehouse,
  warehouses,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;

  /*
   * null = new warehouse.
   */
  warehouse: Warehouse | null;

  warehouses: readonly Warehouse[];

  onCreated?: (warehouse: Warehouse) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const isEdit =
    warehouse !== null;

  const {
    profile,
  } =
    useAccessProfile();

  /*
   * Restaurant-wide warehouses need access to
   * the whole restaurant.
   */
  const canCreateParent =
    Boolean(
      profile &&
        canAtTenant(
          profile,
          INV.warehouseCreate,
        ),
    );

  const {
    branches,
  } =
    useBranchContext();

  const createWarehouse =
    useCreateWarehouse();

  const updateWarehouse =
    useUpdateWarehouse(
      warehouse?.id ?? "",
    );

  const initial =
    useMemo<WarehouseFormValues>(
      () =>
        warehouse
          ? {
              name: warehouse.name,
              type: warehouse.type === "store" ? "child" : warehouse.type,
              branchId: warehouse.branchId ?? "",
              storageKind: pickableStorageKind(
                warehouse.storageKind,
              ),
              relocationWarehouseId:
                warehouse.relocationWarehouseId ??
                "",
            }
          : {
              ...NEW_WAREHOUSE,
              branchId:
                branches.length === 1
                  ? branches[0].id
                  : "",
            },
      [warehouse, branches],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<WarehouseFormValues>({
      schema:
        warehouseFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        INVALID_WAREHOUSE_BRANCH_ASSIGNMENT:
          "branchId",
        RELOCATION_WAREHOUSE_NOT_FOUND:
          "relocationWarehouseId",
        RELOCATION_WAREHOUSE_ARCHIVED:
          "relocationWarehouseId",
        RELOCATION_WAREHOUSE_IS_SELF:
          "relocationWarehouseId",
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
  }, [open, warehouse?.id]);

  const watched =
    useWatch({
      control:
        form.control,
    }) as WarehouseFormValues;

  const changed =
    !isEdit ||
    Object.keys(
      buildWarehousePatch(
        warehouse,
        {
          name:
            watched.name ??
            "",
          storageKind:
            watched.storageKind,
          relocationWarehouseId:
            watched.relocationWarehouseId,
        },
      ),
    ).length > 0;

  const relocationOptions =
    useMemo(
      () =>
        relocationCandidates(
          warehouses,
          warehouse?.id ?? null,
        ),
      [warehouses, warehouse?.id],
    );

  const onSubmit =
    submit(
      async (values) => {
        const name =
          values.name.trim();

        if (
          isWarehouseNameTaken(
            warehouses,
            name,
            warehouse?.id,
          )
        ) {
          form.setError(
            "name",
            {
              type: "server",
              message: t(
                "warehouses.form.errors.nameTaken",
              ),
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        if (warehouse) {
          const patch =
            buildWarehousePatch(
              warehouse,
              values,
            );

          if (
            Object.keys(patch)
              .length > 0
          ) {
            await updateWarehouse.mutateAsync(
              patch,
            );
          }

          toast.success(
            t("warehouses.form.saved", {
              name,
            }),
          );
        } else {
          const created =
            await createWithFreshCode(
              values,
            );

          toast.success(
            t("warehouses.form.created", {
              name,
            }),
          );

          onCreated?.(created);
        }

        onOpenChange(false);
      },
    );

  async function createWithFreshCode(
    values: WarehouseFormValues,
  ) {
    for (
      let attempt = 0;
      ;
      attempt += 1
    ) {
      try {
        return await createWarehouse.mutateAsync(
          toCreateWarehouseRequest(
            values,
            generateWarehouseCode(
              values.name,
              attempt,
            ),
          ),
        );
      } catch (error) {
        if (
          attempt < 2 &&
          toApiError(error).code ===
            "WAREHOUSE_CODE_ALREADY_EXISTS"
        ) {
          continue;
        }

        throw error;
      }
    }
  }

  const branchName =
    warehouse?.branchId
      ? (branches.find(
          (branch) =>
            branch.id ===
            warehouse.branchId,
        )?.name ?? "—")
      : null;

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={
        isEdit
          ? t("warehouses.form.editTitle", {
              name: warehouse.name,
            })
          : t("warehouses.form.createTitle")
      }
      description={
        isEdit
          ? undefined
          : t(
              "warehouses.form.createDescription",
            )
      }
      submitLabel={
        isEdit
          ? t("common.save")
          : t("warehouses.form.create")
      }
      submitDisabled={!changed}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="warehouse-name"
        label={t("warehouses.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="warehouse-name"
          autoComplete="off"
          maxLength={150}
          placeholder={t(
            "warehouses.form.namePlaceholder",
          )}
          {...form.register("name")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="storageKind"
        render={({ field }) => (
          <div className="grid gap-2">
            <p className="type-label font-medium text-fg">
              {t("warehouses.fields.storageKind")}
            </p>
            <SelectableCardGroup
              aria-label={t(
                "warehouses.fields.storageKind",
              )}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              className="grid gap-2 sm:grid-cols-2"
              options={STORAGE_KINDS.map(
                (kind) => {
                  const Icon =
                    STORAGE_KIND_ICON[kind];

                  return {
                    value: kind,
                    title: (
                      <span className="inline-flex items-center gap-2">
                        <Icon
                          aria-hidden="true"
                          className="size-4 text-brand-primary"
                        />
                        {t(
                          `warehouses.storage.${kind}.label`,
                        )}
                      </span>
                    ),
                    description: t(
                      `warehouses.storage.${kind}.description`,
                    ),
                  };
                },
              )}
            />
          </div>
        )}
      />

      {isEdit ? (
        <InfoBanner
          tone="neutral"
          icon={
            warehouse.type === "parent" ? (
              <Building2 />
            ) : (
              <MapPin />
            )
          }
          title={
            warehouse.type === "parent"
              ? t("warehouses.types.parent.label")
              : t("warehouses.form.inBranch", {
                  name: branchName,
                })
          }
          description={t(
            "warehouses.form.placeFixed",
          )}
        />
      ) : (
        <>
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <div className="grid gap-2">
                <p className="type-label font-medium text-fg">
                  {t("warehouses.fields.type")}
                </p>
                <SelectableCardGroup
                  aria-label={t(
                    "warehouses.fields.type",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={(value) => {
                    field.onChange(value);

                    if (value === "parent") {
                      form.setValue(
                        "branchId",
                        "",
                      );
                    }
                  }}
                  options={[
                    {
                      value: "child",
                      title: t(
                        "warehouses.types.child.label",
                      ),
                      description: t(
                        "warehouses.types.child.description",
                      ),
                    },
                    {
                      value: "parent",
                      disabled:
                        !canCreateParent,
                      title: t(
                        "warehouses.types.parent.label",
                      ),
                      description:
                        canCreateParent
                          ? t(
                              "warehouses.types.parent.description",
                            )
                          : t(
                              "warehouses.types.parent.tenantOnly",
                            ),
                    },
                  ]}
                />
              </div>
            )}
          />

          {watched.type === "child" && (
            <Controller
              control={form.control}
              name="branchId"
              render={({ field }) => (
                <FormField
                  id="warehouse-branch"
                  label={t(
                    "warehouses.fields.branch",
                  )}
                  required
                  error={fieldErrorText(
                    errors.branchId,
                    t,
                  )}
                >
                  <Combobox
                    options={branches.map(
                      (branch) => ({
                        value:
                          branch.id,
                        label:
                          branch.name,
                      }),
                    )}
                    value={field.value}
                    onValueChange={
                      field.onChange
                    }
                    onBlur={
                      field.onBlur
                    }
                    placeholder={t(
                      "warehouses.form.branchPlaceholder",
                    )}
                    emptyLabel={t(
                      "common.noMatches",
                    )}
                  />
                </FormField>
              )}
            />
          )}

          <p className="type-caption text-fg-muted">
            {t(
              "warehouses.form.costingNote",
            )}
          </p>
        </>
      )}

      <Controller
        control={form.control}
        name="relocationWarehouseId"
        render={({ field }) => (
          <FormField
            id="warehouse-relocation"
            label={`${t(
              "warehouses.fields.relocation",
            )} (${t(
              "common.optional",
            )})`}
            description={t(
              "warehouses.form.relocationHint",
            )}
            error={fieldErrorText(
              errors.relocationWarehouseId,
              t,
            )}
          >
            <Combobox
              id="warehouse-relocation"
              options={[
                {
                  value: "",
                  label: t(
                    "warehouses.form.noRelocation",
                  ),
                },
                ...relocationOptions.map(
                  (option) => ({
                    value:
                      option.id,
                    label:
                      option.name,
                  }),
                ),
              ]}
              value={field.value}
              onValueChange={
                field.onChange
              }
              onBlur={
                field.onBlur
              }
              placeholder={t(
                "warehouses.form.noRelocation",
              )}
              emptyLabel={t(
                "common.noMatches",
              )}
            />
          </FormField>
        )}
      />
    </FormSheet>
  );
}
