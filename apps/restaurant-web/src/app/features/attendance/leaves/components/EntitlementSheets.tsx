import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  adjustSchema,
  allocateSchema,
  bulkAllocateSchema,
  formatDays,
  useAdjustEntitlement,
  useAllocate,
  useBulkAllocate,
  useLeaveTypes,
  type AdjustFormValues,
  type AllocateFormValues,
  type BulkAllocateFormValues,
  type LeaveBalance,
} from "@onsetway/self-service";

import {
  formatDay,
} from "../../../../lib/calendar-day";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  useEmployee,
} from "../../../hr/employees/employees.queries";

import {
  proratedDays,
} from "../carry-over-logic";

const ALL = "all";

function TypeSelect({
  id,
  value,
  onChange,
  error,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const types =
    useLeaveTypes(false);

  return (
    <FormField
      id={id}
      label={t("form.type")}
      required
      error={error}
    >
      <Select
        aria-label={t("form.type")}
        dir={i18n.dir()}
        value={value || undefined}
        placeholder={t("form.typePlaceholder")}
        onValueChange={(next) => onChange(next ?? "")}
        options={(types.data ?? [])
          .filter((type) => type.active)
          .map((type) => ({
            value: type.id,
            label: t("entitlement.typeOption", { name: type.name, days: formatDays(type.annualDays, i18n.resolvedLanguage ?? "en") }),
          }))}
      />
    </FormField>
  );
}

/*
 * W3 §6 (FR-ATT-018): hired this year → what
 * the empty days will give (before any
 * carry-over). Nothing when days are written
 * by hand or the whole balance applies.
 */
function ProrataNote({
  annualDays,
  hireDate,
  year,
  locale,
  written,
}: {
  annualDays: number | undefined;
  hireDate: string | null | undefined;
  year: number;
  locale: string;
  written: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  if (written || !annualDays || !hireDate || !Number.isInteger(year)) return null;

  const days =
    proratedDays(annualDays, hireDate, year);

  if (days === annualDays) return null;

  return (
    <InfoBanner
      tone="info"
      title={t("entitlement.prorated", {
        days: formatDays(days, locale),
        annual: formatDays(annualDays, locale),
      })}
      description={t("entitlement.proratedHint", {
        date: formatDay(hireDate.slice(0, 10), locale, { day: "numeric", month: "long", year: "numeric" }),
      })}
    />
  );
}

/*
 * ==========================================
 * GIVE ONE EMPLOYEE A BALANCE
 * ==========================================
 *
 * POST /attendance/leave-entitlements
 * (att.leave_entitlement.configure). Empty
 * days = the type's yearly days — cut to the
 * part of the year left for someone hired
 * this year, plus what was carried over from
 * last year (W3 §6). Days written by hand are
 * given as they are.
 */
export function AllocateSheet({
  employeeId,
  employeeName,
  year,
  typeId = "",
  onOpenChange,
}: {
  employeeId: string;
  employeeName: string;
  year: number;
  typeId?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const allocate =
    useAllocate();

  const employee =
    useEmployee(employeeId);

  const types =
    useLeaveTypes(false);

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AllocateFormValues>({
      schema: allocateSchema,
      defaultValues: {
        employeeId,
        typeId,
        year: String(year),
        days: "",
      },
      fieldCodes: {
        ENTITLEMENT_ALREADY_ALLOCATED: "typeId",
        LEAVE_TYPE_NOT_FOUND: "typeId",
        EMPLOYEE_TERMINATED: "employeeId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const values =
    useWatch({
      control: form.control,
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("entitlement.title", { name: employeeName })}
      description={t("entitlement.description")}
      submitLabel={t("entitlement.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty || Boolean(typeId)}
      alert={alert}
      onSubmit={submit(async (v) => {
        await allocate.mutateAsync({
          employee_id: v.employeeId,
          leave_type_id: v.typeId,
          year: Number(v.year),
          ...(v.days.trim() ? { allocated_days: Number(v.days) } : {}),
        });
        toast.success(t("entitlement.done", { name: employeeName }));
        onOpenChange(false);
      })}
      size="sm"
    >
      <ProrataNote
        annualDays={types.data?.find((type) => type.id === values.typeId)?.annualDays}
        hireDate={employee.data?.hireDate}
        year={Number(values.year)}
        locale={locale}
        written={Boolean(values.days?.trim())}
      />
      <Controller
        control={form.control}
        name="typeId"
        render={({ field }) => (
          <TypeSelect
            id="entitlement-type"
            value={field.value}
            onChange={field.onChange}
            error={fieldErrorText(errors.typeId, t)}
          />
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="entitlement-year"
          label={t("entitlement.year")}
          required
          error={fieldErrorText(errors.year, t)}
        >
          <Input
            id="entitlement-year"
            inputMode="numeric"
            dir="ltr"
            {...form.register("year")}
          />
        </FormField>
        <FormField
          id="entitlement-days"
          label={t("entitlement.days")}
          description={t("entitlement.daysProrataHint")}
          error={fieldErrorText(errors.days, t)}
        >
          <Input
            id="entitlement-days"
            inputMode="decimal"
            dir="ltr"
            {...form.register("days")}
          />
        </FormField>
      </div>
    </FormSheet>
  );
}

/*
 * ==========================================
 * GIVE EVERYONE A BALANCE (bulk)
 * ==========================================
 *
 * POST /attendance/leave-entitlements/bulk:
 * only employees who don't have this type
 * for this year yet (others stay as they are).
 */
export function BulkAllocateSheet({
  year,
  onOpenChange,
}: {
  year: number;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const {
    branches,
  } =
    useBranchContext();

  const bulk =
    useBulkAllocate();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<BulkAllocateFormValues>({
      schema: bulkAllocateSchema,
      defaultValues: {
        typeId: "",
        year: String(year),
        branchId: "",
        days: "",
      },
      fieldCodes: {
        LEAVE_TYPE_NOT_FOUND: "typeId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("entitlement.bulkTitle")}
      description={t("entitlement.bulkDescription")}
      submitLabel={t("entitlement.bulkSubmit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        const result =
          await bulk.mutateAsync({
            leave_type_id: v.typeId,
            year: Number(v.year),
            ...(v.branchId ? { branch_id: v.branchId } : {}),
            ...(v.days.trim() ? { allocated_days: Number(v.days) } : {}),
          });

        toast.success(
          result.created > 0
            ? t("entitlement.bulkDone", { count: result.created })
            : t("entitlement.bulkNone"),
        );
        onOpenChange(false);
      })}
      size="sm"
    >
      <Controller
        control={form.control}
        name="typeId"
        render={({ field }) => (
          <TypeSelect
            id="bulk-type"
            value={field.value}
            onChange={field.onChange}
            error={fieldErrorText(errors.typeId, t)}
          />
        )}
      />
      <Controller
        control={form.control}
        name="branchId"
        render={({ field }) => (
          <FormField
            id="bulk-branch"
            label={t("job.branch")}
          >
            <Select
              aria-label={t("job.branch")}
              dir={i18n.dir()}
              value={field.value || ALL}
              onValueChange={(next) => field.onChange(next === ALL ? "" : (next ?? ""))}
              options={[
                { value: ALL, label: t("entitlement.allBranches") },
                ...branches.map((branch) => ({ value: branch.id, label: branch.name })),
              ]}
            />
          </FormField>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="bulk-year"
          label={t("entitlement.year")}
          required
          error={fieldErrorText(errors.year, t)}
        >
          <Input
            id="bulk-year"
            inputMode="numeric"
            dir="ltr"
            {...form.register("year")}
          />
        </FormField>
        <FormField
          id="bulk-days"
          label={t("entitlement.days")}
          description={t("entitlement.daysProrataHint")}
          error={fieldErrorText(errors.days, t)}
        >
          <Input
            id="bulk-days"
            inputMode="decimal"
            dir="ltr"
            {...form.register("days")}
          />
        </FormField>
      </div>
      <InfoBanner
        tone="neutral"
        title={t("entitlement.bulkNote")}
        description={t("entitlement.prorataNote")}
      />
    </FormSheet>
  );
}

/*
 * ==========================================
 * CHANGE A BALANCE
 * ==========================================
 *
 * PATCH /attendance/leave-entitlements/:id
 * { allocated_days, reason } — never below
 * the days already used (422 BELOW_USED_DAYS);
 * the reason goes into the history.
 */
export function AdjustSheet({
  balance,
  employeeName,
  onOpenChange,
}: {
  balance: LeaveBalance;
  employeeName: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const adjust =
    useAdjustEntitlement();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<AdjustFormValues>({
      schema: adjustSchema(balance.used),
      defaultValues: {
        days: String(balance.allocated),
        reason: "",
      },
      fieldCodes: {
        BELOW_USED_DAYS: "days",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("adjust.title", { type: balance.typeName })}
      description={t("adjust.description", {
        name: employeeName,
        used: formatDays(balance.used, locale),
      })}
      submitLabel={t("adjust.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={submit(async (v) => {
        await adjust.mutateAsync({
          id: balance.entitlementId as string,
          body: {
            allocated_days: Number(v.days),
            reason: v.reason.trim(),
          },
        });
        toast.success(t("adjust.done"));
        onOpenChange(false);
      })}
      size="sm"
    >
      <FormField
        id="adjust-days"
        label={t("adjust.days")}
        required
        error={fieldErrorText(errors.days, t)}
      >
        <Input
          id="adjust-days"
          inputMode="decimal"
          dir="ltr"
          isInvalid={Boolean(errors.days)}
          {...form.register("days")}
        />
      </FormField>
      <FormField
        id="adjust-reason"
        label={t("adjust.reason")}
        required
        error={fieldErrorText(errors.reason, t)}
      >
        <Textarea
          id="adjust-reason"
          rows={3}
          maxLength={500}
          isInvalid={Boolean(errors.reason)}
          {...form.register("reason")}
        />
      </FormField>
    </FormSheet>
  );
}
