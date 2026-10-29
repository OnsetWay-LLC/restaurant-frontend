import {
  useState,
} from "react";

import {
  Building2,
  Pencil,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  Input,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  formatMoney,
  currencyDecimals,
} from "../../../lib/money";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  branchConfigSchema,
  toBranchConfig,
  type BranchConfigValues,
} from "../tax-logic";

import {
  usePutBranchConfig,
  useTaxBranches,
} from "../tax.queries";

import type {
  TaxBranch,
} from "../tax.types";

/*
 * ==========================================
 * BRANCH TAX DETAILS (§6)
 * ==========================================
 *
 * Each branch: its tax number, commercial
 * registration, e-invoicing system (a free
 * code for now: JOFOTARA, ZATCA…) and the
 * exemption amount it may approve on its own
 * (§13; in the branch's currency, empty = a
 * manager always decides). A branch whose
 * rate differs from the head office's says so.
 */
function BranchTaxSheet({
  branch,
  onOpenChange,
}: {
  branch: TaxBranch;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const put =
    usePutBranchConfig();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<BranchConfigValues>({
      schema: branchConfigSchema,
      defaultValues: {
        taxRegistrationNumber: branch.taxRegistrationNumber ?? "",
        commercialRegistrationNumber: branch.commercialRegistrationNumber ?? "",
        einvoiceSystem: branch.einvoiceSystem ?? "",
        exemptionThreshold: branch.exemptionThreshold === null ? "" : String(branch.exemptionThreshold),
      },
      fieldCodes: {
        TAX_REGISTRATION_ALREADY_USED: "taxRegistrationNumber",
        COMMERCIAL_REGISTRATION_ALREADY_USED: "commercialRegistrationNumber",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(async (values) => {
      const body = toBranchConfig(branch, values);

      if (Object.keys(body).length > 0) {
        await put.mutateAsync({ branchId: branch.id, body });
      }

      toast.success(t("branches.saved", { name: branch.name }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("branches.editTitle", { name: branch.name })}
      description={t("branches.editDescription")}
      submitLabel={t("form.save")}
      submitDisabled={!isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="branch-tax-number"
        label={t("branches.fields.taxNumber")}
        error={fieldErrorText(errors.taxRegistrationNumber, t)}
      >
        <Input
          id="branch-tax-number"
          dir="ltr"
          autoComplete="off"
          maxLength={50}
          autoFocus
          isInvalid={Boolean(errors.taxRegistrationNumber)}
          {...form.register("taxRegistrationNumber")}
        />
      </FormField>
      <FormField
        id="branch-cr-number"
        label={t("branches.fields.crNumber")}
        error={fieldErrorText(errors.commercialRegistrationNumber, t)}
      >
        <Input
          id="branch-cr-number"
          dir="ltr"
          autoComplete="off"
          maxLength={50}
          isInvalid={Boolean(errors.commercialRegistrationNumber)}
          {...form.register("commercialRegistrationNumber")}
        />
      </FormField>
      <FormField
        id="branch-einvoice"
        label={t("branches.fields.einvoice")}
        description={t("branches.fields.einvoiceHint")}
        error={fieldErrorText(errors.einvoiceSystem, t)}
      >
        <Input
          id="branch-einvoice"
          dir="ltr"
          autoComplete="off"
          maxLength={30}
          className="font-mono uppercase"
          placeholder="JOFOTARA"
          isInvalid={Boolean(errors.einvoiceSystem)}
          {...form.register("einvoiceSystem")}
        />
      </FormField>
      <FormField
        id="branch-threshold"
        label={t("branches.fields.threshold", { currency: branch.currencyCode ?? "" })}
        description={t("branches.fields.thresholdHint")}
        error={fieldErrorText(errors.exemptionThreshold, t)}
      >
        <Input
          id="branch-threshold"
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
          className="w-40"
          isInvalid={Boolean(errors.exemptionThreshold)}
          {...form.register("exemptionThreshold")}
        />
      </FormField>
    </FormSheet>
  );
}

export function BranchesPanel({
  canConfigure,
}: {
  canConfigure: boolean;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const branches =
    useTaxBranches();

  const countryName =
    useCountryName();

  const [
    editing,
    setEditing,
  ] =
    useState<TaxBranch | null>(null);

  if (branches.isPending) {
    return <Skeleton className="h-64 w-full" />;
  }

  const locale =
    i18n.resolvedLanguage ?? "en";

  return (
    <div className="space-y-4">
      <p className="type-body-sm text-fg-secondary">{t("branches.intro")}</p>

      <ul className="divide-y divide-border rounded-card border border-border bg-surface">
        {(branches.data ?? []).map((branch) => (
          <li
            key={branch.id}
            className={`flex flex-col gap-3 p-4 md:flex-row md:items-start ${branch.isActive ? "" : "bg-surface-muted/40"}`}
          >
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-5"
            >
              <Building2 />
            </span>
            <div className="min-w-0 flex-1 space-y-1.5">
              <p className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-fg">{branch.name}</span>
                {branch.isHeadOffice && <Badge variant="primary">{t("branches.headOffice")}</Badge>}
                {!branch.isActive && <Badge variant="neutral">{t("branches.inactive")}</Badge>}
                {branch.activeOverrides > 0 && (
                  <Link
                    to={`/tax/overrides?branch=${branch.id}`}
                    className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                  >
                    <Badge variant="warning">{t("branches.overridden", { count: branch.activeOverrides })}</Badge>
                  </Link>
                )}
              </p>
              <p className="type-caption text-fg-muted">
                {countryName(branch.countryCode)} · <bdi dir="ltr">{branch.currencyCode ?? "—"}</bdi>
              </p>
              <dl className="grid gap-x-6 gap-y-1 type-caption sm:grid-cols-2">
                <div className="flex gap-1.5">
                  <dt className="text-fg-muted">{t("branches.fields.taxNumber")}:</dt>
                  <dd>
                    {branch.taxRegistrationNumber ? (
                      <bdi
                        dir="ltr"
                        className="font-mono text-fg"
                      >
                        {branch.taxRegistrationNumber}
                      </bdi>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-warning">
                        <TriangleAlert
                          aria-hidden="true"
                          className="size-3.5"
                        />
                        {t("branches.missing")}
                      </span>
                    )}
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-fg-muted">{t("branches.fields.crNumber")}:</dt>
                  <dd>
                    <bdi
                      dir="ltr"
                      className="font-mono text-fg"
                    >
                      {branch.commercialRegistrationNumber ?? "—"}
                    </bdi>
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-fg-muted">{t("branches.fields.einvoice")}:</dt>
                  <dd>
                    <bdi
                      dir="ltr"
                      className="font-mono text-fg"
                    >
                      {branch.einvoiceSystem ?? "—"}
                    </bdi>
                  </dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="text-fg-muted">{t("branches.thresholdShort")}:</dt>
                  <dd className="text-fg">
                    {branch.exemptionThreshold === null ? (
                      t("branches.thresholdNone")
                    ) : (
                      <bdi dir="ltr">
                        {formatMoney(branch.exemptionThreshold, locale, currencyDecimals(branch.currencyCode))} {branch.currencyCode}
                      </bdi>
                    )}
                  </dd>
                </div>
              </dl>
            </div>
            {canConfigure && (
              <Button
                size="sm"
                variant="outline"
                className="shrink-0"
                onClick={() => setEditing(branch)}
              >
                <Pencil
                  aria-hidden="true"
                  className="size-4"
                />
                {t("form.edit")}
              </Button>
            )}
          </li>
        ))}
      </ul>

      {editing && (
        <BranchTaxSheet
          branch={editing}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}
    </div>
  );
}
