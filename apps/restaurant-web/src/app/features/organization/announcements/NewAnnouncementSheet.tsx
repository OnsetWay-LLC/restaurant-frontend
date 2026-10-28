import {
  useEffect,
} from "react";

import {
  Building2,
  Megaphone,
  MapPin,
  UserCog,
} from "lucide-react";

import {
  Controller,
  useWatch,
  type FieldError,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  CheckboxList,
  FormField,
  Input,
  NotificationItem,
  SelectableCardGroup,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useServerForm,
} from "../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../security/users/components/field-error";

import {
  useRoleNames,
} from "../../security/users/use-role-names";

import {
  useRoleCatalog,
} from "../../security/users/users.queries";

import {
  allowedAudiences,
  announcementSchema,
  buildAnnouncementRequest,
  type AnnouncementValues,
} from "./announcement-logic";

import {
  useCreateAnnouncement,
} from "./announcements.queries";

import {
  BODY_MAX,
  TITLE_MAX,
  type AudienceType,
} from "./announcements.types";

const EMPTY: AnnouncementValues = {
  title: "",
  body: "",
  audience: "branches",
  branchIds: [],
  roleIds: [],
};

const AUDIENCE_ICON: Record<AudienceType, typeof Building2> = {
  all: Building2,
  branches: MapPin,
  roles: UserCog,
};

/*
 * ==========================================
 * NEW ANNOUNCEMENT
 * ==========================================
 *
 * POST /notifications/announcements
 * (ntf.announcement.create, contract N-5 §3):
 * a title, the text, and who gets it —
 * everyone, some branches, or some roles
 * ("everyone" and "roles" only with the
 * permission on the whole restaurant). A live
 * preview shows it as it will look in the
 * bell. On success: how many people got it.
 */
export function NewAnnouncementSheet({
  open,
  onOpenChange,
  wholeRestaurant,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  wholeRestaurant: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/notifications",
    );

  const {
    t: tNotifications,
  } =
    useTranslation(
      "notifications",
    );

  const create =
    useCreateAnnouncement();

  const {
    branches,
  } =
    useBranchContext();

  const roles =
    useRoleCatalog(open && wholeRestaurant);

  const roleName =
    useRoleNames();

  const audiences =
    allowedAudiences(wholeRestaurant);

  const {
    form,
    alert,
    clearAlert,
    submit,
  } =
    useServerForm<AnnouncementValues>({
      schema:
        announcementSchema,
      defaultValues:
        EMPTY,
      fieldCodes: {
        ANNOUNCEMENT_AUDIENCE_REQUIRED: "branchIds",
        BRANCH_NOT_FOUND: "branchIds",
        ROLE_NOT_FOUND: "roleIds",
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
      control:
        form.control,
    }) as AnnouncementValues;

  useEffect(() => {
    if (open) {
      form.reset(EMPTY);
      clearAlert();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const onSubmit =
    submit(
      async (form_) => {
        const sent =
          await create.mutateAsync(
            buildAnnouncementRequest(form_),
          );

        toast.success(t("announcements.sent", { count: sent.recipients }));
        onOpenChange(false);
      },
    );

  return (
    <FormSheet
      open={open}
      onOpenChange={onOpenChange}
      title={t("announcements.form.title")}
      description={t("announcements.form.description")}
      submitLabel={t("announcements.form.send")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      <FormField
        id="announcement-title"
        label={t("announcements.fields.title")}
        required
        description={t("announcements.fields.left", { count: TITLE_MAX - (values.title?.length ?? 0) })}
        error={fieldErrorText(errors.title, t)}
      >
        <Input
          id="announcement-title"
          dir="auto"
          maxLength={TITLE_MAX}
          autoComplete="off"
          placeholder={t("announcements.fields.titlePlaceholder")}
          isInvalid={Boolean(errors.title)}
          {...form.register("title")}
        />
      </FormField>

      <FormField
        id="announcement-body"
        label={t("announcements.fields.body")}
        required
        description={t("announcements.fields.left", { count: BODY_MAX - (values.body?.length ?? 0) })}
        error={fieldErrorText(errors.body, t)}
      >
        <Textarea
          id="announcement-body"
          dir="auto"
          rows={5}
          maxLength={BODY_MAX}
          placeholder={t("announcements.fields.bodyPlaceholder")}
          isInvalid={Boolean(errors.body)}
          {...form.register("body")}
        />
      </FormField>

      <FormField
        id="announcement-audience"
        label={t("announcements.fields.audience")}
        required
      >
        <Controller
          control={form.control}
          name="audience"
          render={({ field }) => (
            <SelectableCardGroup
              aria-label={t("announcements.fields.audience")}
              dir={i18n.dir()}
              value={field.value}
              onValueChange={(value) => field.onChange(value as AudienceType)}
              options={audiences.map((audience) => {
                const Icon = AUDIENCE_ICON[audience];

                return {
                  value: audience,
                  title: t(`announcements.audience.${audience}`),
                  description: t(`announcements.audience.${audience}Hint`),
                  icon: <Icon />,
                };
              })}
            />
          )}
        />
      </FormField>

      {values.audience === "branches" && (
        <FormField
          id="announcement-branches"
          label={t("announcements.fields.branches")}
          required
          error={fieldErrorText(errors.branchIds as FieldError | undefined, t)}
        >
          <Controller
            control={form.control}
            name="branchIds"
            render={({ field }) => (
              <CheckboxList
                aria-label={t("announcements.fields.branches")}
                selectAllLabel={branches.length > 1 ? t("announcements.fields.allBranches") : undefined}
                value={field.value}
                onValueChange={field.onChange}
                isInvalid={Boolean(errors.branchIds)}
                options={branches.map((branch) => ({
                  value: branch.id,
                  label: branch.name,
                }))}
              />
            )}
          />
        </FormField>
      )}

      {values.audience === "roles" && (
        <FormField
          id="announcement-roles"
          label={t("announcements.fields.roles")}
          required
          error={fieldErrorText(errors.roleIds as FieldError | undefined, t)}
        >
          {roles.isPending ? (
            <Skeleton className="h-32 rounded-2xl" />
          ) : (
            <Controller
              control={form.control}
              name="roleIds"
              render={({ field }) => (
                <CheckboxList
                  aria-label={t("announcements.fields.roles")}
                  value={field.value}
                  onValueChange={field.onChange}
                  isInvalid={Boolean(errors.roleIds)}
                  options={(roles.data ?? [])
                    .filter((role) => role.isActive)
                    .map((role) => ({
                      value: role.id,
                      label: roleName(role.code) || role.name,
                    }))}
                />
              )}
            />
          )}
        </FormField>
      )}

      {/* How it will look in the bell */}
      <section
        aria-label={t("announcements.form.preview")}
        className="space-y-2"
      >
        <p className="type-label text-fg-secondary">{t("announcements.form.preview")}</p>
        <ul className="rounded-2xl border border-dashed border-border p-2">
          <NotificationItem
            compact
            unread
            icon={<Megaphone />}
            tone="brand"
            title={values.title?.trim() || t("announcements.form.previewTitle")}
            description={values.body?.trim() || t("announcements.form.previewBody")}
            time={tNotifications("groups.today")}
          />
        </ul>
      </section>
    </FormSheet>
  );
}
