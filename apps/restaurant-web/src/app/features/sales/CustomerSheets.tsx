import {
  useState,
} from "react";

import {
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
  Button,
  Checkbox,
  FormField,
  InfoBanner,
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useIdempotencyKey,
  shouldKeepIdempotencyKey,
} from "../../lib/idempotency";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  CRM,
} from "../crm/crm-common";

import {
  CustomerPicker,
} from "../crm/crm-ui";

import {
  SAL,
  useCreateSalCustomer,
  useOverrideHold,
  useSaveContact,
  useSetCreditLimit,
  useUpdateSalCustomer,
  type Contact,
  type SalCustomer,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  amountOf,
  contactBody,
  contactProblems,
  CUSTOMER_STATUSES,
  CUSTOMER_TYPES,
  customerBody,
  customerProblems,
  EMPTY_ADDRESS,
  EMPTY_CONTACT,
  EMPTY_CUSTOMER,
  limitProblems,
  overrideReasonOk,
  statusProblem,
  type AddressValues,
  type ContactValues,
  type CustomerStatus,
  type CustomerType,
  type CustomerValues,
} from "./sales-logic";

import {
  UserSelect,
} from "./sales-ui";

function addressOf(value: SalCustomer["billing_address"]): AddressValues {
  return { line1: String(value?.line1 ?? ""), city: String(value?.city ?? ""), country: String(value?.country ?? "") };
}

function valuesOf(row: SalCustomer): CustomerValues {
  return {
    customer_type: row.customer_type,
    legal_name_ar: row.legal_name_ar ?? "",
    legal_name_en: row.legal_name_en ?? "",
    tax_registration_no: row.tax_registration_no ?? "",
    billing: row.billing_address ? addressOf(row.billing_address) : EMPTY_ADDRESS,
    shipping: row.shipping_address ? addressOf(row.shipping_address) : EMPTY_ADDRESS,
    payment_terms_days: row.payment_terms_days != null ? String(row.payment_terms_days) : "",
    default_currency_code: row.default_currency_code ?? "",
    credit_limit: "",
    credit_warning_threshold_pct: row.credit_warning_threshold_pct != null ? String(row.credit_warning_threshold_pct) : "",
    sales_rep_user_id: row.sales_rep_user_id ?? "",
    collector_user_id: row.collector_user_id ?? "",
    house_account_enabled: Boolean(row.house_account_enabled),
  };
}

function AddressFields({
  prefix,
  title,
  value,
  onChange,
}: {
  prefix: string;
  title: string;
  value: AddressValues;
  onChange: (value: AddressValues) => void;
}) {
  const { t } = useTranslation("restaurant/sales");

  return (
    <fieldset className="space-y-3 rounded-card border border-border p-3">
      <legend className="px-1 type-label text-fg">{title}</legend>
      <FormField id={`${prefix}-line1`} label={t("fields.addressLine")}>
        <Input id={`${prefix}-line1`} maxLength={200} value={value.line1} onChange={(event) => onChange({ ...value, line1: event.target.value })} />
      </FormField>
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField id={`${prefix}-city`} label={t("fields.city")}>
          <Input id={`${prefix}-city`} maxLength={100} value={value.city} onChange={(event) => onChange({ ...value, city: event.target.value })} />
        </FormField>
        <FormField id={`${prefix}-country`} label={t("fields.country")}>
          <Input id={`${prefix}-country`} maxLength={100} value={value.country} onChange={(event) => onChange({ ...value, country: event.target.value })} />
        </FormField>
      </div>
    </fieldset>
  );
}

/*
 * ------------------------------------------
 * New / edit corporate customer (§1)
 * ------------------------------------------
 * The type and the opening credit limit are
 * set once (the limit needs its own
 * permission). The house account needs a link
 * to a CRM customer file.
 */
export function CustomerFormSheet({
  customer,
  onClose,
}: {
  customer?: SalCustomer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const navigate = useNavigate();
  const showError = useSalErrorToast();
  const canLimit = useCan(SAL.creditLimitManage);
  const canCrm = useCan(CRM.customerView);
  const create = useCreateSalCustomer();
  const update = useUpdateSalCustomer();
  const editing = Boolean(customer);
  const [values, setValues] = useState<CustomerValues>(customer ? valuesOf(customer) : EMPTY_CUSTOMER);
  const [crm, setCrm] = useState<{ id: string; name: string } | null>(customer?.linked_crm_customer_id ? { id: customer.linked_crm_customer_id, name: customer.linked_crm_customer_name ?? t("customer.linkedCrm") } : null);
  const [tried, setTried] = useState(false);
  const problems = customerProblems(values, { withLimit: !editing && canLimit });
  const houseProblem = values.house_account_enabled && !crm ? "validation.houseNeedsCrm" : null;
  const shown = (key: keyof CustomerValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof CustomerValues>(key: K, value: CustomerValues[K]) => setValues({ ...values, [key]: value });
  const currencyLocked = editing && Boolean(customer?.default_currency_code);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={editing ? t("customers.editTitle") : t("customers.newTitle")}
      description={t("customers.formHint")}
      submitLabel={editing ? t("common.save") : t("customers.create")}
      isSubmitting={create.isPending || update.isPending}
      isDirty={tried || Boolean(values.legal_name_ar || values.tax_registration_no)}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || houseProblem) return;

        const body = customerBody(values, { create: !editing, withLimit: canLimit });

        if (crm) body.linked_crm_customer_id = crm.id;
        else if (editing && customer?.linked_crm_customer_id) body.linked_crm_customer_id = null;

        if (currencyLocked) delete body.default_currency_code;

        try {
          if (customer) {
            await update.mutateAsync({ id: customer.id, body });
            toast.success(t("customers.saved"));
            onClose();
          } else {
            const row = await create.mutateAsync(body);

            toast.success(t("customers.created"));
            onClose();
            navigate(`/sales/customers/${row.id}`);
          }
        } catch (error) {
          showError(error);
        }
      }}
    >
      {!editing && (
        <FormField id="sal-type" label={t("fields.customerType")} required>
          <Select
            aria-label={t("fields.customerType")}
            dir={i18n.dir()}
            value={values.customer_type}
            onValueChange={(value) => set("customer_type", value as CustomerType)}
            options={CUSTOMER_TYPES.map((type) => ({ value: type, label: t(`customerType.${type}`) }))}
          />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="sal-name-ar" label={t("fields.legalNameAr")} required error={shown("legal_name_ar")}>
          <Input id="sal-name-ar" dir="rtl" maxLength={200} value={values.legal_name_ar} onChange={(event) => set("legal_name_ar", event.target.value)} />
        </FormField>
        <FormField id="sal-name-en" label={t("fields.legalNameEn")} error={shown("legal_name_en")}>
          <Input id="sal-name-en" dir="ltr" maxLength={200} value={values.legal_name_en} onChange={(event) => set("legal_name_en", event.target.value)} />
        </FormField>
      </div>
      <FormField id="sal-tax-no" label={t("fields.taxNo")} description={t("customers.taxNoHint")} required={values.customer_type === "company"} error={shown("tax_registration_no")}>
        <Input id="sal-tax-no" dir="ltr" maxLength={40} value={values.tax_registration_no} onChange={(event) => set("tax_registration_no", event.target.value)} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="sal-terms" label={t("fields.paymentTerms")} description={t("customers.termsHint")} error={shown("payment_terms_days")}>
          <Input id="sal-terms" inputMode="numeric" dir="ltr" value={values.payment_terms_days} onChange={(event) => set("payment_terms_days", event.target.value)} />
        </FormField>
        <FormField id="sal-currency" label={t("fields.currency")} description={currencyLocked ? t("customers.currencyLocked") : t("customers.currencyHint")} error={shown("default_currency_code")}>
          <Input id="sal-currency" dir="ltr" maxLength={3} disabled={currencyLocked} value={values.default_currency_code} onChange={(event) => set("default_currency_code", event.target.value.toUpperCase())} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {!editing && canLimit && (
          <FormField id="sal-limit" label={t("fields.creditLimit")} error={shown("credit_limit")}>
            <Input id="sal-limit" inputMode="decimal" dir="ltr" value={values.credit_limit} onChange={(event) => set("credit_limit", event.target.value)} />
          </FormField>
        )}
        <FormField id="sal-warn" label={t("fields.warningPct")} description={t("customers.warningHint")} error={shown("credit_warning_threshold_pct")}>
          <Input id="sal-warn" inputMode="numeric" dir="ltr" value={values.credit_warning_threshold_pct} onChange={(event) => set("credit_warning_threshold_pct", event.target.value)} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="sal-rep" label={t("fields.salesRep")}>
          <UserSelect id="sal-rep" label={t("fields.salesRep")} value={values.sales_rep_user_id} onChange={(value) => set("sales_rep_user_id", value)} noneLabel={t("common.none")} />
        </FormField>
        <FormField id="sal-collector" label={t("fields.collector")}>
          <UserSelect id="sal-collector" label={t("fields.collector")} value={values.collector_user_id} onChange={(value) => set("collector_user_id", value)} noneLabel={t("common.none")} />
        </FormField>
      </div>
      <AddressFields prefix="sal-billing" title={t("fields.billingAddress")} value={values.billing} onChange={(value) => set("billing", value)} />
      <AddressFields prefix="sal-shipping" title={t("fields.shippingAddress")} value={values.shipping} onChange={(value) => set("shipping", value)} />

      <section className="space-y-3 rounded-card border border-border p-3">
        <h3 className="type-label text-fg">{t("customers.houseTitle")}</h3>
        <p className="type-caption text-fg-secondary">{t("customers.houseHint")}</p>
        {canCrm ? (
          <FormField id="sal-crm" label={t("fields.crmCustomer")} description={t("customers.crmHint")}>
            <CustomerPicker id="sal-crm" value={crm?.id ?? ""} selectedLabel={crm?.name} label={t("fields.crmCustomer")} onPick={(picked) => setCrm(picked ? { id: picked.id, name: picked.name } : null)} />
          </FormField>
        ) : (
          <InfoBanner tone="neutral" title={crm ? t("customers.crmLinkedNoAccess") : t("customers.crmNoAccess")} />
        )}
        {crm && canCrm && (
          <Button type="button" variant="ghost" size="sm" onClick={() => setCrm(null)}>
            {t("customers.unlinkCrm")}
          </Button>
        )}
        <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
          <span>{t("fields.houseAccount")}</span>
          <Switch checked={values.house_account_enabled} onCheckedChange={(value) => set("house_account_enabled", value)} />
        </label>
        {tried && houseProblem && <p className="type-caption text-danger">{t(houseProblem)}</p>}
      </section>
    </FormSheet>
  );
}

/*
 * Status: blacklisted / on hold / inactive stop
 * credit sales; receipts are always accepted.
 */
export function CustomerStatusSheet({
  customer,
  onClose,
}: {
  customer: SalCustomer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const update = useUpdateSalCustomer();
  const [status, setStatus] = useState<CustomerStatus>(customer.status);
  const [reason, setReason] = useState(customer.blacklist_reason ?? "");
  const [tried, setTried] = useState(false);
  const problem = statusProblem(status, reason);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("customers.statusTitle")}
      description={t("customers.statusHint")}
      submitLabel={t("common.save")}
      submitVariant={status === "blacklisted" ? "destructive" : "primary"}
      isSubmitting={update.isPending}
      isDirty={status !== customer.status}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await update.mutateAsync({ id: customer.id, body: { status, ...(status === "blacklisted" ? { blacklist_reason: reason.trim() } : {}) } });
          toast.success(t("customers.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="sal-status" label={t("fields.status")} required>
        <Select aria-label={t("fields.status")} dir={i18n.dir()} value={status} onValueChange={(value) => setStatus(value as CustomerStatus)} options={CUSTOMER_STATUSES.map((value) => ({ value, label: t(`status.${value}`) }))} />
      </FormField>
      {status !== "active" && <InfoBanner tone="warning" title={t("customers.blocksCredit")} description={t("customers.receiptsStillOk")} />}
      {status === "blacklisted" && (
        <FormField id="sal-blacklist-reason" label={t("fields.blacklistReason")} required error={tried && problem ? t(problem) : undefined}>
          <Textarea id="sal-blacklist-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
      )}
    </FormSheet>
  );
}

export function ContactSheet({
  customerId,
  contact,
  onClose,
}: {
  customerId: string;
  contact?: Contact;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const save = useSaveContact();
  const [values, setValues] = useState<ContactValues>(contact ? { full_name: contact.full_name, role: contact.role ?? "", phone: contact.phone ?? "", email: contact.email ?? "", is_primary: contact.is_primary } : EMPTY_CONTACT);
  const [tried, setTried] = useState(false);
  const problems = contactProblems(values);
  const shown = (key: keyof ContactValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={contact ? t("contacts.editTitle") : t("contacts.newTitle")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.full_name || values.phone || values.email)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: customerId, contactId: contact?.id, body: contactBody(values) });
          toast.success(t("contacts.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="contact-name" label={t("fields.fullName")} required error={shown("full_name")}>
        <Input id="contact-name" maxLength={150} value={values.full_name} onChange={(event) => setValues({ ...values, full_name: event.target.value })} />
      </FormField>
      <FormField id="contact-role" label={t("fields.role")}>
        <Input id="contact-role" maxLength={100} value={values.role} onChange={(event) => setValues({ ...values, role: event.target.value })} />
      </FormField>
      <FormField id="contact-phone" label={t("fields.phone")} error={shown("phone")}>
        <Input id="contact-phone" dir="ltr" inputMode="tel" maxLength={30} value={values.phone} onChange={(event) => setValues({ ...values, phone: event.target.value })} />
      </FormField>
      <FormField id="contact-email" label={t("fields.email")} error={shown("email")}>
        <Input id="contact-email" type="email" dir="ltr" value={values.email} onChange={(event) => setValues({ ...values, email: event.target.value })} />
      </FormField>
      <label className="flex items-center gap-2 type-body-sm text-fg">
        <Checkbox checked={values.is_primary} onCheckedChange={(checked) => setValues({ ...values, is_primary: checked === true })} />
        {t("contacts.primary")}
      </label>
    </FormSheet>
  );
}

export function CreditLimitSheet({
  customer,
  onClose,
}: {
  customer: SalCustomer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const save = useSetCreditLimit();
  const [limit, setLimit] = useState(customer.credit_limit ? String(Number(customer.credit_limit)) : "");
  const [pct, setPct] = useState(customer.credit_warning_threshold_pct != null ? String(customer.credit_warning_threshold_pct) : "");
  const [tried, setTried] = useState(false);
  const problems = limitProblems(limit, pct);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("credit.limitTitle")}
      description={t("credit.limitHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={tried}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: customer.id, body: { credit_limit: amountOf(limit), ...(pct.trim() ? { credit_warning_threshold_pct: Number(pct) } : {}) } });
          toast.success(t("credit.limitSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="credit-limit" label={t("fields.creditLimit")} required error={tried && problems.limit ? t(problems.limit) : undefined}>
        <Input id="credit-limit" inputMode="decimal" dir="ltr" value={limit} onChange={(event) => setLimit(event.target.value)} />
      </FormField>
      <FormField id="credit-pct" label={t("fields.warningPct")} description={t("customers.warningHint")} error={tried && problems.pct ? t(problems.pct) : undefined}>
        <Input id="credit-pct" inputMode="numeric" dir="ltr" value={pct} onChange={(event) => setPct(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * A time-limited exception to the credit hold
 * (§1): reason 10–500, optional cap.
 */
export function OverrideSheet({
  customer,
  onClose,
}: {
  customer: SalCustomer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const save = useOverrideHold();
  const { key, renew } = useIdempotencyKey();
  const [reason, setReason] = useState("");
  const [max, setMax] = useState("");
  const [tried, setTried] = useState(false);
  const maxBad = max.trim() !== "" && amountOf(max) === null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("credit.overrideTitle")}
      description={t("credit.overrideHint")}
      submitLabel={t("credit.override")}
      isSubmitting={save.isPending}
      isDirty={Boolean(reason || max)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!overrideReasonOk(reason) || maxBad) return;

        try {
          await save.mutateAsync({ id: customer.id, key, body: { reason: reason.trim(), ...(max.trim() ? { max_amount: amountOf(max) } : {}) } });
          renew();
          toast.success(t("credit.overridden"));
          onClose();
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) renew();
          showError(error);
        }
      }}
    >
      <FormField id="override-reason" label={t("fields.reason")} description={t("common.reasonHint", { min: 10, max: 500 })} required error={tried && !overrideReasonOk(reason) ? t("validation.reason10") : undefined}>
        <Textarea id="override-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
      <FormField id="override-max" label={t("fields.maxAmount")} description={t("credit.maxHint")} error={tried && maxBad ? t("validation.amount") : undefined}>
        <Input id="override-max" inputMode="decimal" dir="ltr" value={max} onChange={(event) => setMax(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
