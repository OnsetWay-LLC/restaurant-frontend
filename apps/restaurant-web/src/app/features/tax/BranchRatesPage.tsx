import {
  useState,
} from "react";

import {
  Building2,
  Info,
  Pencil,
  Percent,
  RotateCcw,
  X,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  buttonVariants,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  SectionCard,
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
  useCanForBranch,
} from "../../lib/use-head-office-can";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useOneBranch,
} from "../attendance/components/use-attendance-helpers";

import {
  OverrideStatusBadge,
  Rate,
  RateDifference,
  RateSourceBadge,
  TreatmentBadge,
} from "./components/tax-ui";

import {
  TAX,
} from "./tax-permissions";

import {
  overrideFormSchema,
  toRate,
  type OverrideFormValues,
} from "./tax-logic";

import {
  useBranchOverrides,
  useBranchRates,
  useCreateOverride,
  useEndOverride,
} from "./tax.queries";

import type {
  BranchGroupRate,
  RateOverride,
} from "./tax.types";

/*
 * ==========================================
 * MY BRANCH'S RATES — /tax/branch-rates
 * ==========================================
 *
 * TAX v2.1 §6–§7, for the branch picked in
 * the header: the rate each group really uses
 * today (the head office's, the branch's own,
 * 0 / none by treatment, or missing — a setup
 * problem). A branch may set its own rate for
 * a standard group (with a reason, from today
 * or later) and go back to the head office's:
 *
 *   scheduled → cancelled (the one before
 *               takes its days back)
 *   running   → ends today; the head office
 *               rate is back from tomorrow
 *
 * The head office itself uses the base rates
 * (changed on the tax settings page).
 */
function OverrideSheet({
  branchId,
  group,
  onOpenChange,
}: {
  branchId: string;
  group: BranchGroupRate;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const today =
    todayDay();

  const create =
    useCreateOverride(branchId);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<OverrideFormValues>({
      schema: overrideFormSchema(today),
      defaultValues: {
        groupId: group.groupId,
        rate: "",
        effectiveFrom: today,
        reason: "",
      },
      fieldCodes: {
        TAX_RATE_PERIOD_OVERLAP: "effectiveFrom",
        EFFECTIVE_DATE_IN_PAST: "effectiveFrom",
        RATES_NOT_ALLOWED_FOR_TREATMENT: "groupId",
        TAX_GROUP_INACTIVE: "groupId",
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
      await create.mutateAsync({
        tax_group_id: values.groupId,
        rate_value: toRate(values.rate),
        effective_from: values.effectiveFrom,
        reason: values.reason.trim(),
      });
      toast.success(t("branchRates.saved", { group: group.groupName ?? group.groupCode, rate: values.rate.trim() }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("branchRates.overrideTitle", { group: group.groupName ?? group.groupCode })}
      description={t("branchRates.overrideDescription")}
      submitLabel={t("form.save")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <div className="grid grid-cols-2 gap-3 rounded-card bg-surface-muted/60 p-3">
        <div>
          <p className="type-caption text-fg-muted">{t("branchRates.headOfficeRate")}</p>
          <Rate
            value={group.headOfficeRate}
            className="font-semibold text-fg"
          />
        </div>
        <div>
          <p className="type-caption text-fg-muted">{t("branchRates.effective")}</p>
          <Rate
            value={group.effectiveRate}
            className="font-semibold text-fg"
          />
        </div>
      </div>

      <FormField
        id="override-rate"
        label={t("branchRates.newRate")}
        required
        error={fieldErrorText(errors.rate ?? errors.groupId, t)}
      >
        <div className="flex items-center gap-2">
          <Input
            id="override-rate"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            autoFocus
            className="w-32"
            isInvalid={Boolean(errors.rate)}
            {...form.register("rate")}
          />
          <Percent
            aria-hidden="true"
            className="size-4 text-fg-muted"
          />
        </div>
      </FormField>

      <FormField
        id="override-from"
        label={t("rates.fields.from")}
        description={t("branchRates.fromHint")}
        required
        error={fieldErrorText(errors.effectiveFrom, t)}
      >
        <Input
          id="override-from"
          type="date"
          min={today}
          isInvalid={Boolean(errors.effectiveFrom)}
          {...form.register("effectiveFrom")}
        />
      </FormField>

      <FormField
        id="override-reason"
        label={t("branchRates.reason")}
        description={t("branchRates.reasonHint")}
        required
        error={fieldErrorText(errors.reason, t)}
      >
        <Input
          id="override-reason"
          autoComplete="off"
          maxLength={300}
          isInvalid={Boolean(errors.reason)}
          {...form.register("reason")}
        />
      </FormField>
    </FormSheet>
  );
}

function OverrideHistory({
  branchId,
  canChange,
  onEnd,
}: {
  branchId: string;
  canChange: boolean;
  onEnd: (override: RateOverride) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const [
    all,
    setAll,
  ] =
    useState(false);

  const overrides =
    useBranchOverrides(branchId, !all);

  const list =
    overrides.data ?? [];

  return (
    <SectionCard
      title={t("branchRates.historyTitle")}
      icon={<RotateCcw />}
      actions={
        <label className="flex items-center gap-2 type-caption text-fg-secondary">
          {t("branchRates.showEnded")}
          <Switch
            checked={all}
            onCheckedChange={setAll}
          />
        </label>
      }
    >
      {overrides.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : list.length === 0 ? (
        <p className="type-caption text-fg-muted">{all ? t("branchRates.historyEmpty") : t("branchRates.noCurrent")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {list.map((override) => (
            <li
              key={override.id}
              className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-0.5">
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-medium text-fg">{override.groupName ?? override.groupCode}</span>
                  <Rate
                    value={override.rate}
                    className="font-semibold text-fg"
                  />
                  <RateDifference value={override.difference} />
                  <OverrideStatusBadge status={override.status} />
                </p>
                <p className="type-caption text-fg-muted">
                  <bdi>
                    {override.effectiveTo
                      ? t("rates.period", { from: formatDay(override.effectiveFrom, locale), to: formatDay(override.effectiveTo, locale) })
                      : t("rates.since", { from: formatDay(override.effectiveFrom, locale) })}
                  </bdi>
                  {override.createdByName && (
                    <>
                      {" · "}
                      <bdi>{t("branchRates.by", { name: override.createdByName })}</bdi>
                    </>
                  )}
                </p>
                {override.reason && <p className="type-caption text-fg-secondary">«{override.reason}»</p>}
              </div>
              {canChange && (override.status === "active" || override.status === "scheduled") && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => onEnd(override)}
                >
                  {override.status === "scheduled" ? (
                    <X
                      aria-hidden="true"
                      className="size-4"
                    />
                  ) : (
                    <RotateCcw
                      aria-hidden="true"
                      className="size-4"
                    />
                  )}
                  {override.status === "scheduled" ? t("branchRates.cancelScheduled") : t("branchRates.backToHeadOffice")}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </SectionCard>
  );
}

export function BranchRatesPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const branchId =
    useOneBranch(null);

  const rates =
    useBranchRates(branchId);

  const canChange =
    useCanForBranch(TAX.branchRateConfigure, branchId);

  const end =
    useEndOverride(branchId);

  const errorToast =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState<BranchGroupRate | null>(null);

  const [
    ending,
    setEnding,
  ] =
    useState<{ id: string; group: string; scheduled: boolean } | null>(null);

  const data =
    rates.data;

  const isHeadOffice =
    Boolean(data?.branch.isHeadOffice);

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("branchRates.title")}
        description={t("branchRates.description")}
      />

      {!branchId ? (
        <EmptyState
          icon={
            <Building2
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("branchRates.pickBranch")}
        />
      ) : rates.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : rates.isError || !data ? (
        <ErrorState
          title={t("branchRates.error")}
          onRetry={() => {
            void rates.refetch();
          }}
          retryLabel={t("form.retry")}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2 type-body-sm text-fg-secondary">
            <Building2
              aria-hidden="true"
              className="size-4 text-brand-primary"
            />
            <span className="font-semibold text-fg">{data.branch.name}</span>
            {isHeadOffice && <Badge variant="primary">{t("branches.headOffice")}</Badge>}
            <span>·</span>
            <bdi>{t("branchRates.asOf", { date: formatDay(data.asOf, locale) })}</bdi>
          </div>

          {isHeadOffice && (
            <InfoBanner
              tone="info"
              icon={<Info />}
              title={t("branchRates.headOfficeTitle")}
              description={t("branchRates.headOfficeHint")}
              action={
                <Link
                  to="/tax/setup?tab=rates"
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  {t("branchRates.openSetup")}
                </Link>
              }
            />
          )}

          {data.groups.length === 0 ? (
            <EmptyState
              icon={
                <Percent
                  aria-hidden="true"
                  className="size-6"
                />
              }
              title={t("branchRates.empty")}
            />
          ) : (
            <ul className="divide-y divide-border rounded-card border border-border bg-surface">
              {data.groups.map((group) => {
                const editable = canChange && !isHeadOffice && group.treatment === "standard";

                return (
                  <li
                    key={group.groupId}
                    className="flex flex-col gap-3 p-4 md:flex-row md:items-center"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-fg">{group.groupName ?? group.groupCode}</span>
                        <TreatmentBadge treatment={group.treatment} />
                        <RateSourceBadge source={group.source} />
                      </p>
                      {group.treatment === "standard" && (
                        <p className="type-caption text-fg-muted">
                          {t("branchRates.headOfficeRate")}: <Rate value={group.headOfficeRate} />
                          {group.branchRate !== null && (
                            <>
                              {" · "}
                              {t("branchRates.branchRate")}: <Rate value={group.branchRate} />
                            </>
                          )}
                        </p>
                      )}
                      {group.source === "missing" && <p className="type-caption text-danger">{t("branchRates.missingHint")}</p>}
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-end">
                        <p className="type-caption text-fg-muted">{t("branchRates.effective")}</p>
                        {group.treatment === "exempt" ? (
                          <span className="font-semibold text-fg-secondary">{t("branchRates.noTax")}</span>
                        ) : (
                          <Rate
                            value={group.effectiveRate}
                            className="type-section-title font-bold text-fg"
                          />
                        )}
                      </div>
                      {editable && (
                        <div className="flex flex-col gap-1.5">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setEditing(group)}
                          >
                            <Pencil
                              aria-hidden="true"
                              className="size-4"
                            />
                            {t("branchRates.change")}
                          </Button>
                          {group.source === "branch" && group.overrideId && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setEnding({ id: group.overrideId!, group: group.groupName ?? group.groupCode, scheduled: false })}
                            >
                              <RotateCcw
                                aria-hidden="true"
                                className="size-4"
                              />
                              {t("branchRates.backToHeadOffice")}
                            </Button>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          {!isHeadOffice && (
            <OverrideHistory
              branchId={branchId}
              canChange={canChange}
              onEnd={(override) => setEnding({ id: override.id, group: override.groupName ?? override.groupCode, scheduled: override.status === "scheduled" })}
            />
          )}
        </>
      )}

      {editing && (
        <OverrideSheet
          branchId={branchId}
          group={editing}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {ending && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setEnding(null);
            }
          }}
          title={ending.scheduled ? t("branchRates.cancelTitle", { group: ending.group }) : t("branchRates.endTitle", { group: ending.group })}
          description={ending.scheduled ? t("branchRates.cancelDescription") : t("branchRates.endDescription")}
          cancelLabel={t("form.back")}
          confirmLabel={ending.scheduled ? t("branchRates.cancelScheduled") : t("branchRates.backToHeadOffice")}
          confirmLoadingLabel={t("form.saving")}
          onConfirm={async () => {
            await end.mutateAsync(ending.id);
            toast.success(ending.scheduled ? t("branchRates.cancelled") : t("branchRates.ended"));
          }}
          onConfirmError={errorToast}
        />
      )}
    </section>
  );
}
