import {
  useState,
} from "react";

import {
  BadgeCheck,
  Building2,
  ContactRound,
  CreditCard,
  FileText,
  Pencil,
  Plus,
  Receipt,
  ScrollText,
  Tags,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  InfoBanner,
  Meter,
  RowActionsMenu,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Fact,
} from "../banking/banking-ui";

import {
  CRM,
} from "../crm/crm-common";

import {
  ContactSheet,
  CreditLimitSheet,
  CustomerFormSheet,
  CustomerStatusSheet,
  OverrideSheet,
} from "./CustomerSheets";

import {
  InvoiceFormSheet,
} from "./InvoiceSheets";

import {
  InvoicesTable,
} from "./InvoicesPages";

import {
  PriceAgreementSheet,
  PriceAgreementsTable,
} from "./PriceAgreementsPage";

import {
  ReceiptFormSheet,
} from "./ReceiptSheets";

import {
  SAL,
  useContacts,
  useCreditHolds,
  useCreditStatus,
  useCustomerPriceAgreements,
  useDeleteContact,
  useInvoices,
  useReceipts,
  useSalCustomer,
  type Contact,
  type SalCustomer,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useDay,
} from "./sales-hooks";

import {
  availableCredit,
  creditTone,
  creditUsePct,
  customerNameOf,
  numberOf,
} from "./sales-logic";

import {
  DocNo,
  Money,
  SalStatusBadge,
  UserName,
} from "./sales-ui";

import {
  StatementTab,
} from "./StatementTab";

import {
  fromUnits,
  useMoney,
} from "../../lib/money";

type Sheet = "edit" | "status" | "limit" | "override" | "invoice" | "receipt" | "price" | null;

function addressText(value: SalCustomer["billing_address"]): string {
  if (!value) return "—";

  return [value.line1, value.city, value.country].filter((part) => typeof part === "string" && part.trim()).join("، ") || "—";
}

function ProfileTab({
  customer,
}: {
  customer: SalCustomer;
}) {
  const { t } = useTranslation("restaurant/sales");
  const canCrm = useCan(CRM.customerView);

  return (
    <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-3">
      <Fact label={t("fields.customerType")} value={t(`customerType.${customer.customer_type}`)} />
      <Fact label={t("fields.legalNameAr")} value={<bdi>{customer.legal_name_ar}</bdi>} />
      <Fact label={t("fields.legalNameEn")} value={customer.legal_name_en ? <bdi>{customer.legal_name_en}</bdi> : "—"} />
      <Fact label={t("fields.taxNo")} value={<bdi dir="ltr">{customer.tax_registration_no ?? "—"}</bdi>} />
      <Fact label={t("fields.paymentTerms")} value={customer.payment_terms_days != null ? t("customer.days", { count: customer.payment_terms_days }) : t("common.fromSettings")} />
      <Fact label={t("fields.currency")} value={customer.default_currency_code ?? "—"} />
      <Fact label={t("fields.salesRep")} value={<UserName id={customer.sales_rep_user_id} />} />
      <Fact label={t("fields.collector")} value={<UserName id={customer.collector_user_id} />} />
      <Fact label={t("fields.houseAccount")} value={customer.house_account_enabled ? t("common.yes") : t("common.no")} />
      <Fact
        label={t("fields.crmCustomer")}
        value={
          customer.linked_crm_customer_id ? (
            canCrm ? (
              <Link to={`/crm/customers/${customer.linked_crm_customer_id}`} className="font-medium text-brand-primary underline-offset-4 hover:underline">
                {customer.linked_crm_customer_name ?? t("customer.openCrm")}
              </Link>
            ) : (
              t("customer.linkedCrm")
            )
          ) : (
            "—"
          )
        }
      />
      <Fact label={t("fields.billingAddress")} value={addressText(customer.billing_address)} />
      <Fact label={t("fields.shippingAddress")} value={addressText(customer.shipping_address)} />
    </dl>
  );
}

function ContactsTab({
  customer,
}: {
  customer: SalCustomer;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const canUpdate = useCan(SAL.customerUpdate);
  const query = useContacts(customer.id);
  const remove = useDeleteContact();
  const [editing, setEditing] = useState<Contact | "new" | null>(null);
  const [deleting, setDeleting] = useState<Contact | null>(null);
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      {canUpdate && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" disabled={rows.length >= 20} onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("contacts.add")}
          </Button>
        </div>
      )}
      {rows.length === 0 ? (
        <EmptyState icon={<ContactRound aria-hidden="true" className="size-6" />} title={query.isPending ? t("common.loading") : t("contacts.empty")} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <li key={row.id} className="space-y-1 rounded-card border border-border bg-surface p-3">
              <div className="flex flex-wrap items-center gap-2">
                <bdi className="type-body-sm font-semibold text-fg">{row.full_name}</bdi>
                {row.is_primary && <Badge variant="primary">{t("contacts.primary")}</Badge>}
              </div>
              {row.role && <p className="type-caption text-fg-secondary">{row.role}</p>}
              {row.phone && <p className="type-body-sm text-fg" dir="ltr">{row.phone}</p>}
              {row.email && <p className="type-body-sm text-fg" dir="ltr">{row.email}</p>}
              {canUpdate && (
                <div className="flex gap-2 pt-1">
                  <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>
                    {t("common.edit")}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setDeleting(row)}>
                    {t("common.remove")}
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <ContactSheet customerId={customer.id} contact={editing === "new" ? undefined : editing} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("contacts.removeTitle", { name: deleting.full_name })}
          description={t("contacts.removeHint")}
          cancelLabel={t("common.back")}
          confirmLabel={t("common.remove")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync({ id: customer.id, contactId: deleting.id });
            toast.success(t("contacts.removed"));
            setDeleting(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

function CreditTab({
  customer,
  onLimit,
  onOverride,
}: {
  customer: SalCustomer;
  onLimit?: () => void;
  onOverride?: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const status = useCreditStatus(customer.id);
  const holds = useCreditHolds(customer.id);
  const data = status.data;
  const pct = data ? creditUsePct(data.exposure, data.credit_limit) : null;
  const warnAt = data?.credit_warning_threshold_pct ?? customer.credit_warning_threshold_pct;
  const tone = creditTone(pct, warnAt);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap justify-end gap-2">
        {onLimit && (
          <Button variant="outline" size="sm" onClick={onLimit}>
            {t("credit.changeLimit")}
          </Button>
        )}
        {onOverride && (
          <Button variant="outline" size="sm" onClick={onOverride}>
            {t("credit.override")}
          </Button>
        )}
      </div>
      {!data ? (
        <Skeleton className="h-28 w-full" />
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            <StatTile icon={<CreditCard aria-hidden="true" className="size-5" />} label={t("fields.creditLimit")} value={<Money value={data.credit_limit} />} />
            <StatTile icon={<FileText aria-hidden="true" className="size-5" />} label={t("fields.outstanding")} value={<Money value={data.outstanding} />} />
            <StatTile icon={<ScrollText aria-hidden="true" className="size-5" />} label={t("credit.exposure")} value={<Money value={data.exposure} />} tone={tone === "danger" ? "danger" : tone === "warning" ? "warning" : "neutral"} />
            <StatTile icon={<BadgeCheck aria-hidden="true" className="size-5" />} label={t("credit.available")} value={<Money value={data.available ?? fromUnits(availableCredit(data.credit_limit, data.exposure))} />} tone={tone === "success" ? "success" : "neutral"} />
          </div>
          {pct !== null && (
            <div className="space-y-1">
              <Meter value={Math.min(pct, 100)} max={100} label={t("credit.used", { pct })} />
              <p className="type-caption text-fg-secondary">{t("credit.exposureHint")}</p>
            </div>
          )}
        </>
      )}
      <section className="space-y-2">
        <h3 className="type-body font-semibold text-fg">{t("credit.holdsTitle")}</h3>
        {(holds.data ?? []).length === 0 ? (
          <EmptyState title={holds.isPending ? t("common.loading") : t("credit.noHolds")} />
        ) : (
          <ul className="space-y-2">
            {(holds.data ?? []).map((row) => (
              <li key={row.id} className="rounded-card border border-border bg-surface p-3">
                <p className="type-body-sm text-fg">{row.reason}</p>
                <p className="type-caption text-fg-secondary">
                  {row.max_amount != null ? t("credit.upTo", { amount: format(row.max_amount) }) : t("credit.noCap")}
                  {(row.valid_until ?? row.expires_at) ? ` · ${t("credit.until", { date: formatDateTime((row.valid_until ?? row.expires_at) as string, language) })}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function CustomerInvoices({
  customerId,
}: {
  customerId: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const query = useInvoices({ customer_id: customerId, limit: 50 });
  const rows = query.data?.items ?? [];

  if (!rows.length) return <EmptyState title={query.isPending ? t("common.loading") : t("invoices.empty")} />;

  return <InvoicesTable rows={rows} showCustomer={false} />;
}

function CustomerReceipts({
  customerId,
}: {
  customerId: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const query = useReceipts({ customer_id: customerId, limit: 50 });
  const rows = query.data?.items ?? [];

  if (!rows.length) return <EmptyState title={query.isPending ? t("common.loading") : t("receipts.empty")} />;

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("fields.number")}</TableHead>
            <TableHead>{t("fields.date")}</TableHead>
            <TableHead>{t("fields.method")}</TableHead>
            <TableHead>{t("fields.status")}</TableHead>
            <TableHead className="text-end">{t("fields.amount")}</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              <TableCell><DocNo to={`/sales/receipts/${row.id}`}>{numberOf(row) === "—" ? t("receipts.draftNo") : numberOf(row)}</DocNo></TableCell>
              <TableCell>{day(row.voucher_date)}</TableCell>
              <TableCell>{t(`method.${row.payment_method}`, { defaultValue: "—" })}</TableCell>
              <TableCell><SalStatusBadge status={row.status} /></TableCell>
              <TableCell className="text-end"><Money value={row.amount} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function CustomerPrices({
  customerId,
}: {
  customerId: string;
}) {
  const { t } = useTranslation("restaurant/sales");
  const query = useCustomerPriceAgreements(customerId);
  const rows = query.data ?? [];

  if (!rows.length) return <EmptyState icon={<Tags aria-hidden="true" className="size-6" />} title={query.isPending ? t("common.loading") : t("prices.empty")} />;

  return <PriceAgreementsTable rows={rows} showCustomer={false} />;
}

/*
 * ==========================================
 * CUSTOMER — /sales/customers/:id (§1, §10)
 * ==========================================
 *
 * The file, its contacts, credit, documents,
 * agreed prices and statement. Each tab shows
 * only with its view permission.
 */
export function CustomerDetailPage() {
  const { t } = useTranslation("restaurant/sales");
  const language = i18n.resolvedLanguage ?? "en";
  const { id = "" } = useParams();
  const query = useSalCustomer(id);
  const customer = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const [sheet, setSheet] = useState<Sheet>(null);
  const can = {
    update: useCan(SAL.customerUpdate),
    limit: useCan(SAL.creditLimitManage),
    override: useCan(SAL.creditHoldOverride),
    invoiceView: useCan(SAL.invoiceView),
    invoiceCreate: useCan(SAL.invoiceCreate),
    receiptView: useCan(SAL.receiptView),
    receiptCreate: useCan(SAL.receiptCreate),
    priceView: useCan(SAL.priceView),
    priceManage: useCan(SAL.priceManage),
    statement: useCan(SAL.statementView),
  };
  const name = customer ? customerNameOf(customer, language) : "";
  const blocked = customer && customer.status !== "active";
  const menu = customer
    ? [
        ...(can.update ? [{ id: "status", label: t("customers.changeStatus"), onSelect: () => setSheet("status") }] : []),
        ...(can.priceManage ? [{ id: "price", label: t("prices.add"), onSelect: () => setSheet("price") }] : []),
      ]
    : [];

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !customer ? "loading" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/sales/customers", label: t("customers.title") }}
        header={{
          title: <bdi>{name}</bdi>,
          subtitle: customer ? (
            <span className="flex flex-wrap items-center gap-2">
              {customer.customer_no && <bdi dir="ltr">{customer.customer_no}</bdi>}
              <span className="type-caption text-fg-secondary">{t(`customerType.${customer.customer_type}`)}</span>
            </span>
          ) : undefined,
          status: customer ? (
            <span className="flex flex-wrap gap-1.5">
              <SalStatusBadge status={customer.status} />
              {customer.house_account_enabled && <Badge variant="info">{t("customer.house")}</Badge>}
            </span>
          ) : undefined,
          actions: customer ? (
            <div className="flex flex-wrap items-center gap-2">
              {can.invoiceCreate && !blocked && (
                <Button onClick={() => setSheet("invoice")}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t("invoices.add")}
                </Button>
              )}
              {can.receiptCreate && (
                <Button variant={can.invoiceCreate && !blocked ? "outline" : "primary"} onClick={() => setSheet("receipt")}>
                  <Receipt aria-hidden="true" className="size-4" />
                  {t("receipts.add")}
                </Button>
              )}
              {can.update && (
                <Button variant="outline" onClick={() => setSheet("edit")}>
                  <Pencil aria-hidden="true" className="size-4" />
                  {t("common.edit")}
                </Button>
              )}
              {menu.length > 0 && <RowActionsMenu items={menu} label={t("common.more")} dir={i18n.dir()} />}
            </div>
          ) : undefined,
        }}
        notices={
          customer && blocked ? (
            <InfoBanner tone={customer.status === "blacklisted" ? "danger" : "warning"} title={t(`customers.blockedNotice.${customer.status}`)} description={customer.status === "blacklisted" ? (customer.blacklist_reason ?? undefined) : t("customers.receiptsStillOk")} />
          ) : undefined
        }
        tabsLabel={t("common.tabs")}
        tabs={
          customer
            ? [
                { value: "profile", label: t("tabs.profile"), icon: <Building2 />, content: <ProfileTab customer={customer} /> },
                { value: "contacts", label: t("tabs.contacts"), icon: <ContactRound />, content: <ContactsTab customer={customer} /> },
                { value: "credit", label: t("tabs.credit"), icon: <CreditCard />, content: <CreditTab customer={customer} onLimit={can.limit ? () => setSheet("limit") : undefined} onOverride={can.override ? () => setSheet("override") : undefined} /> },
                { value: "invoices", label: t("tabs.invoices"), icon: <FileText />, hidden: !can.invoiceView, content: <CustomerInvoices customerId={customer.id} /> },
                { value: "receipts", label: t("tabs.receipts"), icon: <Receipt />, hidden: !can.receiptView, content: <CustomerReceipts customerId={customer.id} /> },
                { value: "prices", label: t("tabs.prices"), icon: <Tags />, hidden: !can.priceView, content: <CustomerPrices customerId={customer.id} /> },
                { value: "statement", label: t("tabs.statement"), icon: <ScrollText />, hidden: !can.statement, content: <StatementTab customer={customer} /> },
              ]
            : []
        }
      />

      {customer && sheet === "edit" && <CustomerFormSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "status" && <CustomerStatusSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "limit" && <CreditLimitSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "override" && <OverrideSheet customer={customer} onClose={() => setSheet(null)} />}
      {customer && sheet === "invoice" && <InvoiceFormSheet customer={{ id: customer.id, name }} onClose={() => setSheet(null)} />}
      {customer && sheet === "receipt" && <ReceiptFormSheet customer={{ id: customer.id, name }} onClose={() => setSheet(null)} />}
      {customer && sheet === "price" && <PriceAgreementSheet customer={{ id: customer.id, name }} onClose={() => setSheet(null)} />}
    </>
  );
}
