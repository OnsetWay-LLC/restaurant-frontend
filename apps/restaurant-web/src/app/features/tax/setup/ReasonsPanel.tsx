import {
  useState,
} from "react";

import {
  FileBadge,
  Paperclip,
  Pencil,
  Plus,
  Power,
  PowerOff,
  ScrollText,
} from "lucide-react";

import {
  Controller,
} from "react-hook-form";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  Input,
  Skeleton,
  Switch,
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
  reasonFormSchema,
  type ReasonFormValues,
} from "../tax-logic";

import {
  useCreateReason,
  useExemptionReasons,
  usePatchReason,
} from "../tax.queries";

import type {
  ExemptionReason,
} from "../tax.types";

/*
 * ==========================================
 * EXEMPTION REASONS (§12)
 * ==========================================
 *
 * Embassy, charity… what a cashier may pick
 * for a tax-free invoice. Each says whether a
 * certificate number is needed and whether a
 * photo of it must be attached. The code
 * never changes; a reason is turned off, not
 * deleted.
 */
function SwitchRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3.5">
      <span>
        <span className="block font-medium text-fg">{label}</span>
        <span className="type-caption text-fg-muted">{hint}</span>
      </span>
      <Switch
        checked={checked}
        onCheckedChange={onChange}
      />
    </label>
  );
}

function ReasonFormSheet({
  reason,
  onOpenChange,
}: {
  reason: ExemptionReason | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const create =
    useCreateReason();

  const patch =
    usePatchReason();

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ReasonFormValues>({
      schema: reasonFormSchema,
      defaultValues: {
        code: reason?.code ?? "",
        name: reason?.name ?? "",
        requiresCertificate: reason?.requiresCertificate ?? true,
        requiresAttachment: reason?.requiresAttachment ?? false,
        sortOrder: String(reason?.sortOrder ?? 0),
      },
      fieldCodes: {
        EXEMPTION_REASON_CODE_EXISTS: "code",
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
      const body = {
        name: values.name.trim(),
        requires_certificate: values.requiresCertificate,
        requires_attachment: values.requiresAttachment,
        sort_order: Number(values.sortOrder || 0),
      };

      if (reason) {
        await patch.mutateAsync({ id: reason.id, body });
        toast.success(t("reasons.updated", { name: body.name }));
      } else {
        await create.mutateAsync({ ...body, code: values.code.trim().toUpperCase() });
        toast.success(t("reasons.created", { name: body.name }));
      }

      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={reason ? t("reasons.editTitle", { name: reason.name }) : t("reasons.newTitle")}
      description={t("reasons.formDescription")}
      submitLabel={reason ? t("form.save") : t("reasons.create")}
      submitDisabled={Boolean(reason) && !isDirty}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="reason-name"
        label={t("reasons.fields.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="reason-name"
          autoComplete="off"
          maxLength={150}
          autoFocus
          placeholder={t("reasons.fields.namePlaceholder")}
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>
      <FormField
        id="reason-code"
        label={t("reasons.fields.code")}
        description={reason ? t("groups.fields.codeLocked") : t("groups.fields.codeHint")}
        required={!reason}
        error={fieldErrorText(errors.code, t)}
      >
        <Input
          id="reason-code"
          dir="ltr"
          autoComplete="off"
          maxLength={40}
          disabled={Boolean(reason)}
          className="font-mono uppercase"
          placeholder="EMBASSY"
          isInvalid={Boolean(errors.code)}
          {...form.register("code")}
        />
      </FormField>
      <Controller
        control={form.control}
        name="requiresCertificate"
        render={({ field }) => (
          <SwitchRow
            label={t("reasons.fields.certificate")}
            hint={t("reasons.fields.certificateHint")}
            checked={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <Controller
        control={form.control}
        name="requiresAttachment"
        render={({ field }) => (
          <SwitchRow
            label={t("reasons.fields.attachment")}
            hint={t("reasons.fields.attachmentHint")}
            checked={field.value}
            onChange={field.onChange}
          />
        )}
      />
      <FormField
        id="reason-order"
        label={t("reasons.fields.order")}
        description={t("reasons.fields.orderHint")}
        error={fieldErrorText(errors.sortOrder, t)}
      >
        <Input
          id="reason-order"
          dir="ltr"
          inputMode="numeric"
          autoComplete="off"
          className="w-24"
          isInvalid={Boolean(errors.sortOrder)}
          {...form.register("sortOrder")}
        />
      </FormField>
    </FormSheet>
  );
}

export function ReasonsPanel({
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

  const reasons =
    useExemptionReasons(true);

  const patch =
    usePatchReason();

  const errorToast =
    useErrorToast();

  const [
    editing,
    setEditing,
  ] =
    useState<{ reason: ExemptionReason | null } | null>(null);

  const list =
    reasons.data ?? [];

  const addButton =
    canConfigure ? (
      <Button onClick={() => setEditing({ reason: null })}>
        <Plus
          aria-hidden="true"
          className="size-4"
        />
        {t("reasons.add")}
      </Button>
    ) : undefined;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <p className="type-body-sm text-fg-secondary">{t("reasons.intro")}</p>
        {list.length > 0 && addButton}
      </div>

      {reasons.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : list.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <ScrollText
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("reasons.empty")}
            description={t("reasons.emptyHint")}
            action={addButton}
          />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {list.map((reason) => (
            <li
              key={reason.id}
              className={`flex flex-col gap-3 p-4 sm:flex-row sm:items-center ${reason.isActive ? "" : "bg-surface-muted/40"}`}
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-center gap-2">
                  <span className={`font-semibold ${reason.isActive ? "text-fg" : "text-fg-muted"}`}>{reason.name}</span>
                  <bdi
                    dir="ltr"
                    className="rounded bg-surface-muted px-1.5 py-0.5 font-mono type-caption text-fg-secondary"
                  >
                    {reason.code}
                  </bdi>
                  {!reason.isActive && <Badge variant="neutral">{t("groups.inactive")}</Badge>}
                </p>
                <p className="flex flex-wrap gap-3 type-caption text-fg-muted">
                  <span className="inline-flex items-center gap-1">
                    <FileBadge
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {reason.requiresCertificate ? t("reasons.needsCertificate") : t("reasons.noCertificate")}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Paperclip
                      aria-hidden="true"
                      className="size-3.5"
                    />
                    {reason.requiresAttachment ? t("reasons.needsAttachment") : t("reasons.noAttachment")}
                  </span>
                </p>
              </div>
              {canConfigure && (
                <div className="flex shrink-0 gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing({ reason })}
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
                    disabled={patch.isPending}
                    onClick={() => {
                      patch
                        .mutateAsync({ id: reason.id, body: { is_active: !reason.isActive } })
                        .then(() => toast.success(reason.isActive ? t("reasons.deactivated", { name: reason.name }) : t("reasons.activated", { name: reason.name })))
                        .catch(errorToast);
                    }}
                  >
                    {reason.isActive ? (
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
                    {reason.isActive ? t("groups.deactivate") : t("groups.activate")}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      {editing && (
        <ReasonFormSheet
          reason={editing.reason}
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
