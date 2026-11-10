import {
  useState,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  Input,
  Select,
  SelectableCardGroup,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  pricingFormFrom,
  toPricingRequest,
  validatePricingForm,
  type PricingFormErrors,
} from "../transfer-admin-logic";

import {
  usePutPricingPolicy,
} from "../transfer-admin.queries";

import {
  PRICING_METHODS,
  type PricingMethod,
  type PricingPolicy,
  type PricingPolicyForm,
} from "../transfer-admin.types";

import {
  useSheetSubmit,
} from "./use-sheet-submit";

/*
 * ==========================================
 * TRANSFER PRICE POLICY
 * ==========================================
 *
 * PUT /transfers/pricing-policy
 * (trf.pricing_policy.configure)
 *
 * General (no branches) or an exception for
 * one pair of branches (beats the general).
 * Actual cost, or cost + a markup %. Applies
 * to new transfers only.
 *
 * Mounted per opening.
 */
export function PricingPolicySheet({
  policy,
  pair,
  onOpenChange,
}: {
  policy: PricingPolicy | null;
  pair: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    branches,
  } =
    useBranchContext();

  const save =
    usePutPricingPolicy();

  const [
    values,
    setValues,
  ] =
    useState<PricingPolicyForm>(
      () => pricingFormFrom(policy),
    );

  const [
    dirty,
    setDirty,
  ] =
    useState(false);

  const [
    errors,
    setErrors,
  ] =
    useState<PricingFormErrors>({});

  const {
    alert,
    isSubmitting,
    submit,
  } =
    useSheetSubmit();

  const change =
    (next: Partial<PricingPolicyForm>) => {
      setDirty(true);
      setErrors({});
      setValues((current) => ({
        ...current,
        ...next,
      }));
    };

  const onSubmit =
    submit(
      async () => {
        const found =
          validatePricingForm(
            values,
            pair,
          );

        setErrors(found);

        if (Object.keys(found).length > 0) {
          return;
        }

        await save.mutateAsync(
          toPricingRequest(
            values,
            pair,
          ),
        );

        toast.success(
          t("transferPricing.saved"),
        );
        onOpenChange(false);
      },
    );

  const branchOptions =
    branches.map(
      (branch) => ({
        value: branch.id,
        label: branch.name,
      }),
    );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={
        pair
          ? t("transferPricing.pairTitle")
          : t("transferPricing.generalTitle")
      }
      description={t(
        "transferPricing.sheetDescription",
      )}
      submitLabel={t("common.save")}
      isSubmitting={isSubmitting}
      isDirty={dirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {pair && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            id="pricing-source"
            label={t("transferPricing.sourceBranch")}
            required
            error={
              errors.sourceBranchId
                ? t(errors.sourceBranchId)
                : undefined
            }
          >
            <Select
              aria-label={t(
                "transferPricing.sourceBranch",
              )}
              dir={i18n.dir()}
              disabled={Boolean(policy)}
              isInvalid={Boolean(errors.sourceBranchId)}
              value={values.sourceBranchId || undefined}
              placeholder={t("transferPricing.pickBranch")}
              onValueChange={(value) =>
                change({
                  sourceBranchId: value,
                })
              }
              options={branchOptions}
            />
          </FormField>
          <FormField
            id="pricing-destination"
            label={t("transferPricing.destinationBranch")}
            required
            error={
              errors.destinationBranchId
                ? t(errors.destinationBranchId)
                : undefined
            }
          >
            <Select
              aria-label={t(
                "transferPricing.destinationBranch",
              )}
              dir={i18n.dir()}
              disabled={Boolean(policy)}
              isInvalid={Boolean(errors.destinationBranchId)}
              value={values.destinationBranchId || undefined}
              placeholder={t("transferPricing.pickBranch")}
              onValueChange={(value) =>
                change({
                  destinationBranchId: value,
                })
              }
              options={branchOptions}
            />
          </FormField>
        </div>
      )}

      <SelectableCardGroup
        aria-label={t("transferPricing.method")}
        dir={i18n.dir()}
        value={values.method}
        onValueChange={(value) =>
          change({
            method:
              value as PricingMethod,
          })
        }
        className="grid gap-2 sm:grid-cols-2"
        options={PRICING_METHODS.map(
          (method) => ({
            value: method,
            title: t(
              `transferPricing.methods.${method}.title`,
            ),
            description: t(
              `transferPricing.methods.${method}.description`,
            ),
          }),
        )}
      />

      {values.method === "markup_percent" && (
        <FormField
          id="pricing-markup"
          label={t("transferPricing.markup")}
          required
          description={t("transferPricing.markupHint")}
          error={
            errors.markupPercent
              ? t(errors.markupPercent)
              : undefined
          }
        >
          <div className="flex items-center gap-2">
            <Input
              id="pricing-markup"
              inputMode="decimal"
              dir="ltr"
              autoComplete="off"
              className="max-w-28 tabular-nums"
              isInvalid={Boolean(errors.markupPercent)}
              value={values.markupPercent}
              onChange={(event) =>
                change({
                  markupPercent:
                    event.target.value,
                })
              }
            />
            <span className="type-body-sm text-fg-secondary">
              %
            </span>
          </div>
        </FormField>
      )}

      <p className="type-caption text-fg-muted">
        {t("transferPricing.newOnly")}
      </p>
    </FormSheet>
  );
}
