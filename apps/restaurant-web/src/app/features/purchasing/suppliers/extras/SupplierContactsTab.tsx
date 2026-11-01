import {
  useState,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  Mail,
  Phone,
  Plus,
  Star,
  Trash2,
  UserRound,
  Users,
} from "lucide-react";

import {
  fieldErrorText,
  QueryErrorState,
  useErrorToast,
  useServerForm,
} from "@onsetway/app-kit";

import {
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
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  contactBody,
  contactSchema,
  EMPTY_CONTACT,
  useAddContact,
  useDeleteContact,
  useSupplierContacts,
  type ContactValues,
  type SupplierContact,
} from "./supplier-extras";

/*
 * ==========================================
 * SUPPLIER — CONTACTS TAB (PUR §5)
 * ==========================================
 *
 * The people we deal with at the supplier.
 * The primary one comes first — RFQ emails
 * go to the supplier's email, then to them.
 * Add / remove with pur.supplier.update
 * (head office).
 */
export function SupplierContactsTab({
  supplierId,
  canUpdate,
}: {
  supplierId: string;
  canUpdate: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const contacts =
    useSupplierContacts(supplierId);

  const remove =
    useDeleteContact(supplierId);

  const showError =
    useErrorToast();

  const [
    adding,
    setAdding,
  ] =
    useState(false);

  const [
    removing,
    setRemoving,
  ] =
    useState<SupplierContact | null>(null);

  if (contacts.isPending) return <Skeleton className="h-48 rounded-card" />;

  if (contacts.isError) {
    return (
      <QueryErrorState
        error={contacts.error}
        onRetry={() => {
          void contacts.refetch();
        }}
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">{t("contacts.hint")}</p>
        {canUpdate && (
          <Button
            variant="outline"
            onClick={() => setAdding(true)}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("contacts.add")}
          </Button>
        )}
      </div>

      {contacts.data.length === 0 ? (
        <EmptyState
          icon={
            <Users
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("contacts.empty")}
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {contacts.data.map((contact) => (
            <li
              key={contact.id}
              className="flex items-start gap-3 rounded-card border border-border bg-surface p-4"
            >
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
                <UserRound
                  aria-hidden="true"
                  className="size-4"
                />
              </span>
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="type-body-sm font-semibold text-fg">
                    <bdi>{contact.name}</bdi>
                  </p>
                  {contact.is_primary && (
                    <Badge variant="primary">
                      <Star
                        aria-hidden="true"
                        className="size-3"
                      />
                      {t("contacts.primary")}
                    </Badge>
                  )}
                </div>
                {contact.job_title && <p className="type-caption text-fg-secondary"><bdi>{contact.job_title}</bdi></p>}
                <div className="flex flex-wrap gap-x-4 gap-y-1 type-caption text-fg-secondary">
                  {contact.phone && (
                    <a
                      href={`tel:${contact.phone}`}
                      className="inline-flex items-center gap-1 hover:text-fg"
                    >
                      <Phone
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      <span dir="ltr">{contact.phone}</span>
                    </a>
                  )}
                  {contact.email && (
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex min-w-0 items-center gap-1 hover:text-fg"
                    >
                      <Mail
                        aria-hidden="true"
                        className="size-3.5 shrink-0"
                      />
                      <span
                        dir="ltr"
                        className="truncate"
                      >
                        {contact.email}
                      </span>
                    </a>
                  )}
                </div>
              </div>
              {canUpdate && (
                <IconButton
                  variant="ghost"
                  aria-label={t("contacts.remove", { name: contact.name })}
                  onClick={() => setRemoving(contact)}
                  icon={<Trash2 />}
                />
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <ContactSheet
          supplierId={supplierId}
          first={contacts.data.length === 0}
          onOpenChange={setAdding}
        />
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={t("contacts.removeTitle", { name: removing.name })}
          description={removing.is_primary ? t("contacts.removePrimary") : t("contacts.removeDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("contacts.removeConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("contacts.removed", { name: removing.name }));
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function ContactSheet({
  supplierId,
  first,
  onOpenChange,
}: {
  supplierId: string;
  first: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const add =
    useAddContact(supplierId);

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ContactValues>({
      schema: contactSchema,
      defaultValues: { ...EMPTY_CONTACT, is_primary: first },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onSubmit =
    submit(async (values) => {
      const saved = await add.mutateAsync(contactBody(values));

      toast.success(t("contacts.added", { name: saved.name }));
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("contacts.addTitle")}
      description={t("contacts.addDescription")}
      submitLabel={t("contacts.add")}
      isSubmitting={isSubmitting}
      isDirty={isDirty}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      <FormField
        id="contact-name"
        label={t("contacts.fields.name")}
        required
        error={fieldErrorText(errors.name, t)}
      >
        <Input
          id="contact-name"
          isInvalid={Boolean(errors.name)}
          {...form.register("name")}
        />
      </FormField>
      <FormField
        id="contact-job"
        label={t("contacts.fields.jobTitle")}
        error={fieldErrorText(errors.job_title, t)}
      >
        <Input
          id="contact-job"
          placeholder={t("contacts.jobPlaceholder")}
          isInvalid={Boolean(errors.job_title)}
          {...form.register("job_title")}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="contact-phone"
          label={t("contacts.fields.phone")}
          error={fieldErrorText(errors.phone, t)}
        >
          <Input
            id="contact-phone"
            type="tel"
            dir="ltr"
            isInvalid={Boolean(errors.phone)}
            {...form.register("phone")}
          />
        </FormField>
        <FormField
          id="contact-email"
          label={t("contacts.fields.email")}
          error={fieldErrorText(errors.email, t)}
        >
          <Input
            id="contact-email"
            type="email"
            dir="ltr"
            isInvalid={Boolean(errors.email)}
            {...form.register("email")}
          />
        </FormField>
      </div>
      <Controller
        control={form.control}
        name="is_primary"
        render={({ field }) => (
          <label className="flex items-start justify-between gap-4 rounded-card border border-border p-3">
            <span>
              <span className="block type-body-sm font-semibold text-fg">{t("contacts.fields.primary")}</span>
              <span className="block type-caption text-fg-secondary">{t("contacts.primaryHint")}</span>
            </span>
            <Switch
              checked={field.value}
              onCheckedChange={field.onChange}
            />
          </label>
        )}
      />
    </FormSheet>
  );
}
