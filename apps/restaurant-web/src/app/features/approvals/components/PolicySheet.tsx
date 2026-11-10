import {
  useEffect,
  useMemo,
} from "react";

import {
  Plus,
  Trash2,
  X,
} from "lucide-react";

import {
  Controller,
  useFieldArray,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  Combobox,
  FormField,
  Input,
  SelectableCardGroup,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  roleLabel,
} from "../../security/roles/role-logic";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  useRoleCatalog,
  useUsersList,
} from "../../security/users/users.queries";

import {
  policyFormSchema,
  policyFormValues,
  toPutPolicy,
  type PolicyFormValues,
} from "../approvals-logic";

import {
  usePutPolicy,
} from "../approvals.queries";

import {
  MAX_APPROVAL_LEVELS,
  type ApprovalDocumentType,
  type ApprovalPolicy,
} from "../approvals.types";

/*
 * ==========================================
 * ONE APPROVAL SETTING (APR §2)
 * ==========================================
 *
 * PUT /approvals/policies (apr.policy.configure)
 * — create or replace, keyed by kind of
 * document (+ voucher type). Levels are
 * replaced as a whole.
 *
 * - "No approval": it takes effect at once
 * - "Approval in levels": 1–5 levels in order;
 *   each has a name and the roles and/or
 *   people who may sign it (anyone of them)
 *
 * A change applies to documents already
 * waiting too (their current level is read
 * from the new setting) — said under the
 * form.
 */
export function PolicySheet({
  open,
  onOpenChange,
  documentType,
  voucherTypeId,
  title,
  policy,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  documentType: ApprovalDocumentType;
  voucherTypeId: string | null;
  title: string;
  policy: ApprovalPolicy | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const save =
    usePutPolicy();

  const roles =
    useRoleCatalog(open);

  const users =
    useUsersList({
      page: 1,
      limit: 100,
      status: "active",
    });

  const initial =
    useMemo(
      () =>
        policyFormValues(policy),
      [policy],
    );

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<PolicyFormValues>({
      schema:
        policyFormSchema,
      defaultValues:
        initial,
      fieldCodes: {
        APPROVAL_LEVELS_REQUIRED:
          "levels",
        APPROVAL_LEVEL_RANGE_INVALID:
          "levels",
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
  }, [open, policy?.id]);

  const levels =
    useFieldArray({
      control:
        form.control,
      name: "levels",
    });

  const watched =
    useWatch({
      control:
        form.control,
    }) as PolicyFormValues;

  const activeRoles =
    (roles.data ?? []).filter(
      (role) =>
        role.isActive,
    );

  const people =
    users.data?.items ?? [];

  const personName =
    (id: string) =>
      people.find(
        (person) =>
          person.id === id,
      )?.fullName ??
      policy?.levels
        .flatMap((level) => level.users)
        .find((user) => user.id === id)?.name ??
      "—";

  const onSubmit =
    submit(
      async (values) => {
        await save.mutateAsync(
          toPutPolicy(
            documentType,
            voucherTypeId,
            values,
          ),
        );

        toast.success(
          t("settings.saved", {
            name: title,
          }),
        );

        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={t("settings.sheetDescription")}
      submitLabel={t("settings.save")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="lg"
    >
      <Controller
        control={form.control}
        name="requiresApproval"
        render={({ field }) => (
          <SelectableCardGroup
            aria-label={t("settings.modeLabel")}
            dir={i18n.dir()}
            value={field.value ? "levels" : "none"}
            onValueChange={(value) => {
              field.onChange(value === "levels");

              if (value === "levels" && form.getValues("levels").length === 0) {
                levels.append({ name: "", roleCodes: [], userIds: [], minAmount: "", maxAmount: "" });
              }
            }}
            className="grid gap-2 sm:grid-cols-2"
            options={[
              {
                value: "levels",
                title: t("settings.levelsTitle"),
                description: t("settings.levelsHint"),
              },
              {
                value: "none",
                title: t("settings.noneTitle"),
                description: t(`settings.noneHint.${documentType}`),
              },
            ]}
          />
        )}
      />

      {watched.requiresApproval && (
        <section className="space-y-3">
          {errors.levels?.message && (
            <p
              role="alert"
              className="type-caption text-danger"
            >
              {t(errors.levels.message)}
            </p>
          )}

          <ol className="space-y-3">
            {levels.fields.map((level, index) => {
              const chosenRoles =
                watched.levels?.[index]?.roleCodes ?? [];

              const chosenUsers =
                watched.levels?.[index]?.userIds ?? [];

              const levelErrors =
                errors.levels?.[index];

              return (
                <li
                  key={level.id}
                  className="space-y-3 rounded-card border border-border bg-surface p-4"
                >
                  <div className="flex items-center gap-2">
                    <span
                      aria-hidden="true"
                      className="flex size-7 items-center justify-center rounded-full bg-brand-primary type-caption font-bold text-white"
                    >
                      {index + 1}
                    </span>
                    <p className="flex-1 type-label font-semibold text-fg">
                      {t("settings.levelN", { n: index + 1 })}
                      {index > 0 && <span className="ms-1.5 type-caption font-normal text-fg-muted">{t("settings.afterPrevious")}</span>}
                    </p>
                    {levels.fields.length > 1 && (
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        aria-label={t("settings.removeLevel", { n: index + 1 })}
                        onClick={() => levels.remove(index)}
                      >
                        <Trash2
                          aria-hidden="true"
                          className="size-4"
                        />
                      </Button>
                    )}
                  </div>

                  <FormField
                    id={`level-${index}-name`}
                    label={t("settings.levelName")}
                    required
                    error={fieldErrorText(levelErrors?.name, t)}
                  >
                    <Input
                      id={`level-${index}-name`}
                      maxLength={100}
                      placeholder={t("settings.levelNamePlaceholder")}
                      {...form.register(`levels.${index}.name`)}
                    />
                  </FormField>

                  {/* W4 §1: the level applies only to documents in this value range */}
                  <div className="space-y-1.5">
                    <p className="type-label font-medium text-fg">{t("settings.amountRange")}</p>
                    <p className="type-caption text-fg-muted">{t("settings.amountRangeHint")}</p>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <FormField
                        id={`level-${index}-min`}
                        label={t("settings.amountFrom")}
                        error={fieldErrorText(levelErrors?.minAmount, t)}
                      >
                        <Input
                          id={`level-${index}-min`}
                          inputMode="decimal"
                          dir="ltr"
                          autoComplete="off"
                          className="tabular-nums"
                          placeholder={t("settings.amountNoLimit")}
                          {...form.register(`levels.${index}.minAmount`)}
                        />
                      </FormField>
                      <FormField
                        id={`level-${index}-max`}
                        label={t("settings.amountTo")}
                        error={fieldErrorText(levelErrors?.maxAmount, t)}
                      >
                        <Input
                          id={`level-${index}-max`}
                          inputMode="decimal"
                          dir="ltr"
                          autoComplete="off"
                          className="tabular-nums"
                          placeholder={t("settings.amountNoLimit")}
                          {...form.register(`levels.${index}.maxAmount`)}
                        />
                      </FormField>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <p className="type-label font-medium text-fg">{t("settings.whoSigns")}</p>
                    <p className="type-caption text-fg-muted">{t("settings.whoSignsHint")}</p>
                    <div
                      role="group"
                      aria-label={t("settings.rolesOf", { n: index + 1 })}
                      className="flex flex-wrap gap-1.5"
                    >
                      {activeRoles.map((role) => {
                        const on = chosenRoles.includes(role.code);

                        return (
                          <ChoiceChip
                            key={role.id}
                            selected={on}
                            aria-pressed={on}
                            onClick={() =>
                              form.setValue(
                                `levels.${index}.roleCodes`,
                                on ? chosenRoles.filter((code) => code !== role.code) : [...chosenRoles, role.code],
                                { shouldDirty: true, shouldValidate: true },
                              )
                            }
                          >
                            {roleLabel(role)}
                          </ChoiceChip>
                        );
                      })}
                    </div>
                  </div>

                  <FormField
                    id={`level-${index}-people`}
                    label={t("settings.people")}
                    description={t("settings.peopleHint")}
                    error={levelErrors?.roleCodes?.message ? t(levelErrors.roleCodes.message) : undefined}
                  >
                    <Combobox
                      id={`level-${index}-people`}
                      options={people
                        .filter((person) => !chosenUsers.includes(person.id))
                        .map((person) => ({ value: person.id, label: person.fullName }))}
                      value=""
                      onValueChange={(id) => {
                        if (id) {
                          form.setValue(`levels.${index}.userIds`, [...chosenUsers, id], { shouldDirty: true, shouldValidate: true });
                        }
                      }}
                      placeholder={t("settings.addPerson")}
                      emptyLabel={t("settings.noPeople")}
                    />
                  </FormField>

                  {chosenUsers.length > 0 && (
                    <ul className="flex flex-wrap gap-1.5">
                      {chosenUsers.map((id) => (
                        <li key={id}>
                          <ChoiceChip
                            selected
                            aria-label={t("settings.removePerson", { name: personName(id) })}
                            icon={<X />}
                            onClick={() =>
                              form.setValue(
                                `levels.${index}.userIds`,
                                chosenUsers.filter((user) => user !== id),
                                { shouldDirty: true, shouldValidate: true },
                              )
                            }
                          >
                            {personName(id)}
                          </ChoiceChip>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ol>

          {levels.fields.length < MAX_APPROVAL_LEVELS ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => levels.append({ name: "", roleCodes: [], userIds: [], minAmount: "", maxAmount: "" })}
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("settings.addLevel")}
            </Button>
          ) : (
            <p className="type-caption text-fg-muted">{t("settings.maxLevels", { max: MAX_APPROVAL_LEVELS })}</p>
          )}
        </section>
      )}

      <FormField
        id="policy-notes"
        label={`${t("settings.notes")} (${t("settings.optional")})`}
        error={fieldErrorText(errors.notes, t)}
      >
        <Textarea
          id="policy-notes"
          rows={2}
          maxLength={500}
          {...form.register("notes")}
        />
      </FormField>

      <p className="type-caption text-fg-muted">{t("settings.appliesToWaiting")}</p>
    </FormSheet>
  );
}
