import {
  useState,
} from "react";

import {
  HandCoins,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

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
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  formatDay,
  todayDay,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  feePolicySchema,
  feePolicyValues,
  toFeePolicyBody,
  type FeePolicyValues,
} from "../providers-logic";

import {
  useDeleteFeePolicy,
  useFeePolicies,
  useSaveFeePolicy,
} from "../providers.queries";

import {
  BEARERS,
  FEE_TYPES,
  type FeePolicy,
} from "../providers.types";

/*
 * ==========================================
 * WHO PAYS WHICH FEE (DLV §5)
 * ==========================================
 *
 * Per fee (delivery, promotion, service,
 * packaging, small order, tip): the
 * restaurant, the company, the customer, or
 * shared (with the restaurant's %). A
 * campaign's policy (e.g. RAMADAN) wins over
 * the general one for that fee.
 */
function PolicySheet({
  providerId,
  policy,
  onOpenChange,
}: {
  providerId: string;
  policy: FeePolicy | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const save =
    useSaveFeePolicy(providerId, policy?.id ?? null);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<FeePolicyValues>({
      schema: feePolicySchema,
      defaultValues: feePolicyValues(policy, todayDay()),
      fieldCodes: {
        DLV_SHARE_REQUIRED: "share",
        INVALID_DATE_RANGE: "to",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const bearer =
    useWatch({ control: form.control, name: "bearer" });

  const onSubmit =
    submit(async (values) => {
      await save.mutateAsync(toFeePolicyBody(values, Boolean(policy)));
      toast.success(t("fees.saved"));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={policy ? t("fees.editTitle", { fee: t(`fees.type.${policy.feeType}`) }) : t("fees.newTitle")}
      description={t("fees.formDescription")}
      submitLabel={policy ? t("common.save") : t("fees.create")}
      submitDisabled={Boolean(policy) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <Controller
        control={form.control}
        name="feeType"
        render={({ field }) => (
          <FormField
            id="fee-type"
            label={t("fees.fields.fee")}
            description={policy ? t("fees.fields.feeLocked") : undefined}
          >
            <Select
              aria-label={t("fees.fields.fee")}
              dir={i18n.dir()}
              value={field.value}
              disabled={Boolean(policy)}
              onValueChange={field.onChange}
              options={FEE_TYPES.map((type) => ({ value: type, label: t(`fees.type.${type}`) }))}
            />
          </FormField>
        )}
      />
      <Controller
        control={form.control}
        name="bearer"
        render={({ field }) => (
          <FormField
            id="fee-bearer"
            label={t("fees.fields.bearer")}
          >
            <SegmentedControl
              aria-label={t("fees.fields.bearer")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={field.onChange}
              options={BEARERS.map((value) => ({ value, label: t(`fees.bearer.${value}`) }))}
            />
          </FormField>
        )}
      />
      {bearer === "shared" && (
        <FormField
          id="fee-share"
          label={t("fees.fields.share")}
          description={t("fees.fields.shareHint")}
          required
          error={fieldErrorText(errors.share, t)}
        >
          <Input
            id="fee-share"
            dir="ltr"
            inputMode="decimal"
            className="w-24"
            isInvalid={Boolean(errors.share)}
            {...form.register("share")}
          />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="fee-campaign-code"
          label={t("fees.fields.campaignCode")}
          description={policy ? t("fees.fields.campaignLocked") : t("fees.fields.campaignHint")}
          error={fieldErrorText(errors.campaignCode, t)}
        >
          <Input
            id="fee-campaign-code"
            dir="ltr"
            autoComplete="off"
            maxLength={40}
            disabled={Boolean(policy)}
            className="font-mono uppercase"
            placeholder="RAMADAN"
            {...form.register("campaignCode")}
          />
        </FormField>
        <FormField
          id="fee-campaign-name"
          label={t("fees.fields.campaignName")}
          error={fieldErrorText(errors.campaignName, t)}
        >
          <Input
            id="fee-campaign-name"
            autoComplete="off"
            maxLength={120}
            {...form.register("campaignName")}
          />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="fee-from"
          label={t("rules.fields.from")}
          required
          error={fieldErrorText(errors.from, t)}
        >
          <Input
            id="fee-from"
            type="date"
            isInvalid={Boolean(errors.from)}
            {...form.register("from")}
          />
        </FormField>
        <FormField
          id="fee-to"
          label={t("rules.fields.to")}
          error={fieldErrorText(errors.to, t)}
        >
          <Input
            id="fee-to"
            type="date"
            isInvalid={Boolean(errors.to)}
            {...form.register("to")}
          />
        </FormField>
      </div>
      {policy && (
        <Controller
          control={form.control}
          name="isActive"
          render={({ field }) => (
            <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3.5">
              <span className="font-medium text-fg">{t("rules.fields.active")}</span>
              <Switch
                checked={field.value}
                onCheckedChange={field.onChange}
              />
            </label>
          )}
        />
      )}
    </FormSheet>
  );
}

export function FeesTab({
  providerId,
  canManage,
}: {
  providerId: string;
  canManage: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const policies =
    useFeePolicies(providerId);

  const remove =
    useDeleteFeePolicy();

  const errorToast =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState<{ policy: FeePolicy | null } | null>(null);

  const [
    deleting,
    setDeleting,
  ] =
    useState<FeePolicy | null>(null);

  const list =
    policies.data ?? [];

  if (policies.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-caption text-fg-muted">{t("fees.intro")}</p>
        {canManage && (
          <Button onClick={() => setEditing({ policy: null })}>
            <Plus className="size-4" />
            {t("fees.add")}
          </Button>
        )}
      </div>

      {list.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={<HandCoins className="size-6" />}
            title={t("fees.empty")}
            description={t("fees.emptyHint")}
          />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {list.map((policy) => (
            <li
              key={policy.id}
              className={`flex flex-col gap-2 p-4 sm:flex-row sm:items-center ${policy.isActive ? "" : "opacity-60"}`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{t(`fees.type.${policy.feeType}`)}</span>
                  <Badge variant={policy.bearer === "restaurant" ? "warning" : policy.bearer === "shared" ? "info" : "neutral"}>
                    {policy.bearer === "shared" ? t("fees.sharedOf", { percent: policy.restaurantShare ?? 0 }) : t(`fees.bearer.${policy.bearer}`)}
                  </Badge>
                  {policy.campaignCode && (
                    <Badge variant="primary">
                      {policy.campaignName ?? policy.campaignCode}
                    </Badge>
                  )}
                  {!policy.isActive && <Badge variant="neutral">{t("zones.inactive")}</Badge>}
                </p>
                <p className="type-caption text-fg-muted">
                  <bdi>{policy.to ? t("terms.period", { from: formatDay(policy.from, locale), to: formatDay(policy.to, locale) }) : t("terms.since", { from: formatDay(policy.from, locale) })}</bdi>
                </p>
              </div>
              {canManage && (
                <div className="flex shrink-0 gap-1">
                  <IconButton
                    aria-label={t("common.edit")}
                    variant="ghost"
                    icon={<Pencil />}
                    onClick={() => setEditing({ policy })}
                  />
                  <IconButton
                    aria-label={t("fees.delete")}
                    variant="ghost"
                    icon={<Trash2 />}
                    onClick={() => setDeleting(policy)}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <PolicySheet
          providerId={providerId}
          policy={editing.policy}
          onOpenChange={(open) => !open && setEditing(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("fees.deleteTitle", { fee: t(`fees.type.${deleting.feeType}`) })}
          description={t("fees.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("fees.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("fees.deleted"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
