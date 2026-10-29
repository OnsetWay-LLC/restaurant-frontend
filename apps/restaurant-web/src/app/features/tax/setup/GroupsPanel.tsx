import {
  useState,
} from "react";

import {
  Layers,
  Pencil,
  Plus,
  Power,
  PowerOff,
  TriangleAlert,
} from "lucide-react";

import {
  Controller,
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
  InfoBanner,
  Input,
  SelectableCardGroup,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  TreatmentBadge,
} from "../components/tax-ui";

import {
  groupFormSchema,
  type GroupFormValues,
} from "../tax-logic";

import {
  useCreateGroup,
  usePatchGroup,
  useTaxGroup,
  useTaxGroups,
} from "../tax.queries";

import {
  TAX_TREATMENTS,
  type TaxGroup,
} from "../tax.types";

/*
 * ==========================================
 * TAX GROUPS (§3)
 * ==========================================
 *
 * standard (rates per country) · zero rated
 * (taxed at 0%) · exempt (no tax). The code
 * never changes after it's made; the menu
 * points at it. Turning a group off while
 * the menu still uses it makes those sales
 * fail (TAX_GROUP_INACTIVE) — said before.
 */
function GroupFormSheet({
  group,
  onOpenChange,
}: {
  group: TaxGroup | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const create =
    useCreateGroup();

  const patch =
    usePatchGroup();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<GroupFormValues>({
      schema: groupFormSchema,
      defaultValues: {
        code: group?.code ?? "",
        name: group?.name ?? "",
        description: group?.description ?? "",
        treatment: group?.treatment ?? "standard",
      },
      fieldCodes: {
        TAX_GROUP_CODE_EXISTS: "code",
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
      if (group) {
        await patch.mutateAsync({
          id: group.id,
          body: {
            name: values.name.trim(),
            description: values.description.trim() || null,
          },
        });
        toast.success(t("groups.updated", { name: values.name.trim() }));
      } else {
        await create.mutateAsync({
          code: values.code.trim().toUpperCase(),
          name: values.name.trim(),
          ...(values.description.trim() ? { description: values.description.trim() } : {}),
          tax_treatment: values.treatment,
        });
        toast.success(t("groups.created", { name: values.name.trim() }));
      }

      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={group ? t("groups.editTitle", { name: group.name }) : t("groups.newTitle")}
      description={t("groups.formDescription")}
      submitLabel={group ? t("form.save") : t("groups.create")}
      submitDisabled={Boolean(group) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="tax-group-name"
        label={t("groups.fields.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="tax-group-name"
          autoComplete="off"
          maxLength={120}
          autoFocus
          placeholder={t("groups.fields.namePlaceholder")}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>

      <FormField
        id="tax-group-code"
        label={t("groups.fields.code")}
        description={group ? t("groups.fields.codeLocked") : t("groups.fields.codeHint")}
        required={!group}
        error={fieldErrorText(errors.code, t)}
      >
        <Input
          id="tax-group-code"
          dir="ltr"
          autoComplete="off"
          maxLength={40}
          disabled={Boolean(group)}
          className="font-mono uppercase"
          placeholder="STANDARD"
          isInvalid={Boolean(errors.code)}
          {...form.register("code")}
        />
      </FormField>

      <Controller
        control={form.control}
        name="treatment"
        render={({ field }) => (
          <FormField
            id="tax-group-treatment"
            label={t("groups.fields.treatment")}
            description={group ? t("groups.fields.treatmentLocked") : undefined}
          >
            <SelectableCardGroup
              aria-label={t("groups.fields.treatment")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(value) => {
                if (!group) {
                  field.onChange(value);
                }
              }}
              options={TAX_TREATMENTS.map((treatment) => ({
                value: treatment,
                title: t(`treatment.${treatment}.label`),
                description: t(`treatment.${treatment}.description`),
                disabled: Boolean(group) && treatment !== field.value,
              }))}
            />
          </FormField>
        )}
      />

      <FormField
        id="tax-group-description"
        label={t("groups.fields.description")}
        error={fieldErrorText(errors.description, t)}
      >
        <Input
          id="tax-group-description"
          autoComplete="off"
          maxLength={300}
          isInvalid={Boolean(errors.description)}
          {...form.register("description")}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * On / off. Off, while the menu still uses
 * it: say how much will stop selling.
 */
function ToggleGroupDialog({
  group,
  onOpenChange,
}: {
  group: TaxGroup;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const detail =
    useTaxGroup(group.isActive ? group.id : null);

  const patch =
    usePatchGroup();

  const errorToast =
    useErrorToast();

  const usage =
    detail.data?.usage;

  const used =
    Boolean(usage && (usage.menuItems > 0 || usage.channels > 0));

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={group.isActive ? t("groups.deactivateTitle", { name: group.name }) : t("groups.activateTitle", { name: group.name })}
      description={group.isActive ? t("groups.deactivateDescription") : t("groups.activateDescription")}
      cancelLabel={t("form.cancel")}
      confirmLabel={group.isActive ? t("groups.deactivate") : t("groups.activate")}
      confirmLoadingLabel={t("form.saving")}
      confirmVariant={group.isActive ? "destructive" : "primary"}
      confirmDisabled={group.isActive && detail.isPending}
      onConfirm={async () => {
        await patch.mutateAsync({ id: group.id, body: { is_active: !group.isActive } });
        toast.success(group.isActive ? t("groups.deactivated", { name: group.name }) : t("groups.activated", { name: group.name }));
      }}
      onConfirmError={errorToast}
    >
      {group.isActive && used && usage && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("groups.inUseTitle")}
          description={t("groups.inUseDescription", {
            items: t("groups.items", { count: usage.menuItems }),
            channels: t("groups.channels", { count: usage.channels }),
          })}
        />
      )}
    </ConfirmDialog>
  );
}

export function GroupsPanel({
  canConfigure,
}: {
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const groups =
    useTaxGroups();

  const [
    editing,
    setEditing,
  ] =
    useState<{ group: TaxGroup | null } | null>(null);

  const [
    toggling,
    setToggling,
  ] =
    useState<TaxGroup | null>(null);

  const list =
    groups.data ?? [];

  const addButton =
    canConfigure ? (
      <Button onClick={() => setEditing({ group: null })}>
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("groups.add")}
      </Button>
    ) : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-body-sm text-fg-secondary">{t("groups.intro")}</p>
        {list.length > 0 && addButton}
      </div>

      {groups.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : list.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <Layers
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("groups.empty")}
            description={t("groups.emptyHint")}
            action={addButton}
          />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {list.map((group) => (
            <li
              key={group.id}
              className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${group.isActive ? "" : "bg-surface-muted/40"}`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className={`font-semibold ${group.isActive ? "text-fg" : "text-fg-muted"}`}>{group.name}</span>
                  <bdi
                    dir="ltr"
                    className="rounded bg-surface-muted px-1.5 py-0.5 font-mono type-caption text-fg-secondary"
                  >
                    {group.code}
                  </bdi>
                  <TreatmentBadge treatment={group.treatment} />
                  {!group.isActive && <Badge variant="neutral">{t("groups.inactive")}</Badge>}
                </p>
                <p className="type-caption text-fg-muted">{group.description || t(`treatment.${group.treatment}.description`)}</p>
              </div>
              {canConfigure && (
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing({ group })}
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("form.edit")}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setToggling(group)}
                  >
                    {group.isActive ? (
                      <PowerOff
                        aria-hidden="true"
                        className="size-4"
                      />
                    ) : (
                      <Power
                        aria-hidden="true"
                        className="size-4"
                      />
                    )}
                    {group.isActive ? t("groups.deactivate") : t("groups.activate")}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <GroupFormSheet
          group={editing.group}
          onOpenChange={(open) => {
            if (!open) {
              setEditing(null);
            }
          }}
        />
      )}

      {toggling && (
        <ToggleGroupDialog
          group={toggling}
          onOpenChange={(open) => {
            if (!open) {
              setToggling(null);
            }
          }}
        />
      )}
    </div>
  );
}
