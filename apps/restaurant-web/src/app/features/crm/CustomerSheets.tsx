import {
  useState,
} from "react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Checkbox,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  PhoneField,
} from "../../lib/phone-field";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  CRM,
  customerValues,
  useCreateCustomer,
  useCrmConsent,
  useCrmSettings,
  useCustomerLookup,
  useMergeCustomer,
  useUpdateCustomer,
  type Customer,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  blacklistProblem,
  createCustomerBody,
  customerProblems,
  editCustomerBody,
  EMPTY_CUSTOMER,
  GENDERS,
  mergeProblems,
  normalizePhone,
  phoneProblem,
  todayIso,
  type CustomerValues,
  type Gender,
} from "./crm-logic";

import {
  CustomerPicker,
  type PickedCustomer,
} from "./crm-ui";

function CustomerFields({
  values,
  onChange,
  problems,
  tried,
  withPhone,
}: {
  values: CustomerValues;
  onChange: (values: CustomerValues) => void;
  problems: Partial<Record<keyof CustomerValues, string>>;
  tried: boolean;
  withPhone: boolean;
}) {
  const { t } = useTranslation("restaurant/crm");
  const shown = (key: keyof CustomerValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof CustomerValues>(key: K, value: CustomerValues[K]) => onChange({ ...values, [key]: value });

  return (
    <>
      <FormField id="crm-name" label={t("customer.name")} required error={shown("name")}>
        <Input id="crm-name" maxLength={150} value={values.name} onChange={(event) => set("name", event.target.value)} />
      </FormField>
      {withPhone && (
        <FormField id="crm-phone" label={t("customer.phone")} description={t("customer.phoneHint")} required error={shown("phone")}>
          <PhoneField id="crm-phone" value={values.phone} isInvalid={Boolean(shown("phone"))} onChange={(value) => set("phone", value)} />
        </FormField>
      )}
      <FormField id="crm-email" label={t("customer.email")} error={shown("email")}>
        <Input id="crm-email" type="email" dir="ltr" value={values.email} onChange={(event) => set("email", event.target.value)} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="crm-dob" label={t("customer.dob")} error={shown("dob")}>
          <Input id="crm-dob" type="date" dir="ltr" max={todayIso()} value={values.dob} onChange={(event) => set("dob", event.target.value)} />
        </FormField>
        <FormField id="crm-gender" label={t("customer.gender")}>
          <Select
            aria-label={t("customer.gender")}
            dir={i18n.dir()}
            value={values.gender || "none"}
            onValueChange={(value) => set("gender", value === "none" ? "" : (value as Gender))}
            options={[{ value: "none", label: t("customer.genderNone") }, ...GENDERS.map((gender) => ({ value: gender, label: t(`genders.${gender}`) }))]}
          />
        </FormField>
      </div>
      <FormField id="crm-source" label={t("customer.source")} description={t("customer.sourceHint")} error={shown("acquisition_source")}>
        <Input id="crm-source" maxLength={50} value={values.acquisition_source} onChange={(event) => set("acquisition_source", event.target.value)} />
      </FormField>
    </>
  );
}

/*
 * ------------------------------------------
 * New customer (§3) — consent is required.
 * ------------------------------------------
 */
export function NewCustomerSheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const navigate = useNavigate();
  const showError = useCrmErrorToast();
  const canSettings = useCan(CRM.settingsView);
  const canConsent = useCan(CRM.consentView);
  const settings = useCrmSettings(canSettings);

  // The cashier reads the text from the light endpoint (X1 §7).
  const light = useCrmConsent(!canSettings && canConsent);
  const create = useCreateCustomer();
  const [values, setValues] = useState<CustomerValues>(EMPTY_CUSTOMER);
  const [consent, setConsent] = useState(false);
  const [tried, setTried] = useState(false);
  const problems = customerProblems(values, todayIso());
  const phone = useDebouncedValue(phoneProblem(values.phone) ? "" : normalizePhone(values.phone), 400);
  const existing = useCustomerLookup(phone);
  const consentText = canSettings ? settings.data?.consent_text?.trim() : light.data?.text;
  const consentVersion = canSettings ? settings.data?.consent_version : light.data?.version;
  const canReadConsent = canSettings || canConsent;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("customers.newTitle")}
      description={t("customers.newHint")}
      submitLabel={t("customers.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.name || values.phone || values.email)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || !consent) return;

        try {
          const row = await create.mutateAsync(createCustomerBody(values, { version: consentVersion, source: "staff" }));

          toast.success(t("customers.created"));
          onClose();
          navigate(`/crm/customers/${row.id}`);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <CustomerFields values={values} onChange={setValues} problems={problems} tried={tried} withPhone />
      {existing.data && !existing.isPlaceholderData && (
        <InfoBanner
          tone="warning"
          title={t("customers.phoneTaken", { name: existing.data.name })}
          description={
            <Link to={`/crm/customers/${existing.data.id}`} className="font-medium text-brand-primary underline-offset-4 hover:underline" onClick={onClose}>
              {t("customers.openExisting")}
            </Link>
          }
        />
      )}
      <section className="space-y-3 rounded-card border border-border p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="type-label text-fg">{t("consent.title")}</h3>
          {consentText && consentVersion ? <Badge variant="neutral">{t("consent.version", { version: consentVersion })}</Badge> : null}
        </div>
        {consentText ? (
          <p className="max-h-40 overflow-y-auto whitespace-pre-line rounded-control bg-surface-muted p-3 type-body-sm text-fg">{consentText}</p>
        ) : (
          <p className="type-caption text-fg-secondary">{t(canSettings ? "consent.noText" : canReadConsent ? "consent.noTextCashier" : "consent.noPermission")}</p>
        )}
        <label className="flex items-start gap-3 type-body-sm text-fg">
          <Checkbox checked={consent} onCheckedChange={(value) => setConsent(value === true)} aria-invalid={tried && !consent} />
          <span>
            {t("consent.agree")}
            {tried && !consent && <span className="block type-caption text-danger">{t("errors.consent")}</span>}
          </span>
        </label>
      </section>
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * Edit the profile (§3). The phone has its own
 * sheet.
 * ------------------------------------------
 */
export function EditCustomerSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const update = useUpdateCustomer();
  const before = customerValues(customer);
  const [values, setValues] = useState<CustomerValues>(before);
  const [tried, setTried] = useState(false);
  const problems = customerProblems(values, todayIso(), false);
  const body = editCustomerBody(values, before);
  const dirty = Object.keys(body).length > 0;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("customers.editTitle")}
      submitLabel={t("common.save")}
      submitDisabled={!dirty}
      isSubmitting={update.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await update.mutateAsync({ id: customer.id, body });
          toast.success(t("customers.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <CustomerFields values={values} onChange={setValues} problems={problems} tried={tried} withPhone={false} />
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * Change the phone (crm.customer.change-phone).
 * ------------------------------------------
 */
export function PhoneSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const update = useUpdateCustomer();
  const [phone, setPhone] = useState(customer.phone ?? "");
  const [tried, setTried] = useState(false);
  const problem = phoneProblem(phone);
  const changed = normalizePhone(phone) !== normalizePhone(customer.phone ?? "");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("customers.phoneTitle")}
      description={t("customers.phoneDescription")}
      submitLabel={t("common.save")}
      submitDisabled={!changed}
      isSubmitting={update.isPending}
      isDirty={changed}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await update.mutateAsync({ id: customer.id, body: { phone: normalizePhone(phone) } });
          toast.success(t("customers.phoneChanged"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-new-phone" label={t("customer.phone")} required error={tried && problem ? t(problem) : undefined}>
        <PhoneField id="crm-new-phone" value={phone} isInvalid={tried && Boolean(problem)} onChange={setPhone} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * Block / unblock (§3, gap 2: a warning only,
 * the POS doesn't stop the order).
 * ------------------------------------------
 */
export function BlacklistSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const update = useUpdateCustomer();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = blacklistProblem(true, reason, false);

  if (customer.is_blacklisted) {
    return (
      <ConfirmDialog
        open
        onOpenChange={onClose}
        title={t("blacklist.unblockTitle")}
        description={t("blacklist.unblockDescription")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("blacklist.unblock")}
        confirmLoadingLabel={t("common.saving")}
        confirmVariant="primary"
        onConfirm={async () => {
          await update.mutateAsync({ id: customer.id, body: { is_blacklisted: false } });
          toast.success(t("blacklist.unblocked"));
        }}
        onConfirmError={showError}
      />
    );
  }

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("blacklist.title")}
      description={t("blacklist.description")}
      submitLabel={t("blacklist.block")}
      submitVariant="destructive"
      isSubmitting={update.isPending}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await update.mutateAsync({ id: customer.id, body: { is_blacklisted: true, blacklist_reason: reason.trim() } });
          toast.success(t("blacklist.blocked"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-blacklist-reason" label={t("blacklist.reason")} required error={tried && problem ? t(problem) : undefined}>
        <Textarea id="crm-blacklist-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ------------------------------------------
 * Merge a duplicate into this profile (§12).
 * There's no way back: a clear confirm first.
 * ------------------------------------------
 */
export function MergeSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const merge = useMergeCustomer();
  const [duplicate, setDuplicate] = useState<PickedCustomer | null>(null);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const problems = mergeProblems(customer.id, duplicate?.id ?? "", reason);

  return (
    <>
      <FormSheet
        open={!confirming}
        onOpenChange={onClose}
        title={t("merge.title")}
        description={t("merge.description", { name: customer.name })}
        submitLabel={t("merge.next")}
        submitVariant="destructive"
        isSubmitting={merge.isPending}
        isDirty={Boolean(duplicate || reason)}
        size="md"
        onSubmit={async () => {
          setTried(true);

          if (Object.keys(problems).length) return;

          setConfirming(true);
        }}
      >
        <InfoBanner tone="warning" title={t("merge.keeps", { name: customer.name })} description={t("merge.moves")} />
        <FormField id="crm-merge-duplicate" label={t("merge.duplicate")} required error={tried && problems.duplicate ? t(problems.duplicate) : undefined}>
          <CustomerPicker id="crm-merge-duplicate" value={duplicate?.id ?? ""} selectedLabel={duplicate?.name} exclude={customer.id} invalid={tried && Boolean(problems.duplicate)} onPick={setDuplicate} />
        </FormField>
        <FormField id="crm-merge-reason" label={t("merge.reason")} required error={tried && problems.reason ? t(problems.reason) : undefined}>
          <Textarea id="crm-merge-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
      </FormSheet>
      {confirming && duplicate && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setConfirming(false);
          }}
          title={t("merge.confirmTitle")}
          description={t("merge.confirmDescription", { duplicate: duplicate.name, name: customer.name })}
          cancelLabel={t("common.back")}
          confirmLabel={t("merge.confirm")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await merge.mutateAsync({ id: customer.id, duplicateId: duplicate.id, reason: reason.trim() });
            toast.success(t("merge.done"));
            onClose();
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
