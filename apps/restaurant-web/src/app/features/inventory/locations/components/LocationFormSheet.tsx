import {
  useEffect,
  useMemo,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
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
  isolate,
} from "../../inventory-format";

import {
  buildLocationPatch,
  isLocationCodeTaken,
  LOCATION_CODE_MAX,
  LOCATION_NAME_MAX,
  locationFormSchema,
  normalizeLocationCode,
  suggestLocationCode,
  type LocationFormValues,
} from "../locations-logic";

import {
  useCreateLocation,
  useUpdateLocation,
} from "../locations.queries";

import type {
  Location,
} from "../locations.types";

/*
 * ==========================================
 * NEW / EDIT SHELF
 * ==========================================
 *
 * Create: POST /inventory/warehouses/:id/locations
 * Edit:   PATCH /inventory/locations/:id
 * (inv.warehouse.update, v1.5 §1.2)
 *
 * - Label: what's written on the shelf (A-01).
 *   Starts with the first free one; letters,
 *   digits . _ - only, upper-case as you type
 *   (the server saves it that way). Not
 *   repeated in the same warehouse.
 * - Name: what people call it ("Vegetables
 *   rack").
 */
export function LocationFormSheet({
  open,
  onOpenChange,
  warehouseId,
  location,
  locations,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  warehouseId: string;

  /*
   * null = new shelf.
   */
  location: Location | null;

  /*
   * Every shelf of the warehouse (stopped
   * ones too): the label must stay unique.
   */
  locations: readonly Location[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const isEdit =
    location !== null;

  const createLocation =
    useCreateLocation(
      warehouseId,
    );

  const updateLocation =
    useUpdateLocation();

  const initial =
    useMemo<LocationFormValues>(
      () =>
        location
          ? {
              code: location.code,
              name: location.name,
            }
          : {
              code: suggestLocationCode(
                locations.map(
                  (entry) => entry.code,
                ),
              ),
              name: "",
            },
      [location, locations],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<LocationFormValues>({
      schema:
        locationFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        LOCATION_CODE_DUPLICATE:
          "code",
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
  }, [open, location?.id]);

  const onSubmit =
    submit(
      async (values) => {
        const code =
          normalizeLocationCode(
            values.code.trim(),
          );

        if (
          isLocationCodeTaken(
            locations,
            code,
            location?.id,
          )
        ) {
          form.setError(
            "code",
            {
              type: "server",
              message: t(
                "locations.form.errors.codeTaken",
                {
                  code: isolate(code),
                },
              ),
            },
            {
              shouldFocus: true,
            },
          );

          return;
        }

        if (location) {
          const patch =
            buildLocationPatch(
              location,
              values,
            );

          if (
            Object.keys(patch)
              .length > 0
          ) {
            await updateLocation.mutateAsync({
              locationId:
                location.id,
              body: patch,
            });
          }

          toast.success(
            t("locations.form.saved", {
              code: isolate(code),
            }),
          );
        } else {
          await createLocation.mutateAsync({
            code,
            name:
              values.name.trim(),
          });

          toast.success(
            t("locations.form.created", {
              code: isolate(code),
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
          ? t("locations.form.editTitle", {
              code: isolate(location.code),
            })
          : t("locations.form.createTitle")
      }
      description={t(
        "locations.form.description",
      )}
      submitLabel={
        isEdit
          ? t("common.save")
          : t("locations.form.create")
      }
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <Controller
        control={form.control}
        name="code"
        render={({ field }) => (
          <FormField
            id="location-code"
            label={t("locations.fields.code")}
            required
            description={t(
              "locations.form.codeHint",
            )}
            error={fieldErrorText(
              errors.code,
              t,
            )}
          >
            <Input
              id="location-code"
              dir="ltr"
              autoComplete="off"
              maxLength={LOCATION_CODE_MAX}
              className="font-mono uppercase tracking-wider"
              value={field.value}
              onBlur={field.onBlur}
              onChange={(event) =>
                field.onChange(
                  normalizeLocationCode(
                    event.target.value,
                  ),
                )
              }
              isInvalid={Boolean(
                errors.code,
              )}
            />
          </FormField>
        )}
      />

      <FormField
        id="location-name"
        label={t("locations.fields.name")}
        required
        error={fieldErrorText(
          errors.name,
          t,
        )}
      >
        <Input
          id="location-name"
          autoComplete="off"
          maxLength={LOCATION_NAME_MAX}
          placeholder={t(
            "locations.form.namePlaceholder",
          )}
          isInvalid={Boolean(
            errors.name,
          )}
          {...form.register("name")}
        />
      </FormField>
    </FormSheet>
  );
}
