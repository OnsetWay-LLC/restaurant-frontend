import {
  useState,
} from "react";

import {
  Plus,
  Tags,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  SAL,
  useCreatePriceAgreement,
  usePriceAgreementAction,
  usePriceAgreements,
  useResolvePrice,
  type PriceAgreement,
} from "./sales-common";

import {
  useSalErrorToast,
} from "./sales-errors";

import {
  useDay,
  useToday,
} from "./sales-hooks";

import {
  amountOf,
  PRICE_AGREEMENT_STATUSES,
  priceAgreementProblems,
} from "./sales-logic";

import {
  CustomerName,
  Money,
  SaleItemPicker,
  SalCustomerPicker,
  SalStatusBadge,
  StatusSelect,
} from "./sales-ui";

const LIMIT = 25;

export function PriceAgreementsTable({
  rows,
  showCustomer = true,
}: {
  rows: readonly PriceAgreement[];
  showCustomer?: boolean;
}) {
  const { t } = useTranslation("restaurant/sales");
  const day = useDay();
  const showError = useSalErrorToast();
  const canManage = useCan(SAL.priceManage);
  const canApprove = useCan(SAL.priceApprove);
  const action = usePriceAgreementAction();
  const [cancelling, setCancelling] = useState<PriceAgreement | null>(null);

  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            {showCustomer && <TableHead>{t("fields.customer")}</TableHead>}
            <TableHead>{t("fields.item")}</TableHead>
            <TableHead className="text-end">{t("fields.agreedPrice")}</TableHead>
            <TableHead>{t("fields.validFrom")}</TableHead>
            <TableHead>{t("fields.validTo")}</TableHead>
            <TableHead>{t("fields.status")}</TableHead>
            <TableHead />
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.id}>
              {showCustomer && <TableCell><CustomerName id={row.customer_id} name={row.customer_name} /></TableCell>}
              <TableCell><bdi>{row.item_name ?? "—"}</bdi></TableCell>
              <TableCell className="text-end"><Money value={row.agreed_price} /></TableCell>
              <TableCell>{day(row.valid_from)}</TableCell>
              <TableCell>{row.valid_to ? day(row.valid_to) : t("prices.openEnded")}</TableCell>
              <TableCell><SalStatusBadge status={row.status} /></TableCell>
              <TableCell className="text-end">
                <span className="inline-flex gap-1">
                  {canApprove && row.status === "pending_approval" && (
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={action.isPending}
                      onClick={() =>
                        action
                          .mutateAsync({ id: row.id, action: "approve" })
                          .then(() => toast.success(t("prices.approved")))
                          .catch(showError)
                      }
                    >
                      {t("prices.approve")}
                    </Button>
                  )}
                  {canManage && (row.status === "active" || row.status === "pending_approval") && (
                    <Button size="sm" variant="ghost" onClick={() => setCancelling(row)}>
                      {t("prices.cancel")}
                    </Button>
                  )}
                </span>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {cancelling && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setCancelling(null)}
          title={t("prices.cancelTitle")}
          description={t("prices.cancelHint", { item: cancelling.item_name ?? "" })}
          cancelLabel={t("common.back")}
          confirmLabel={t("prices.cancel")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await action.mutateAsync({ id: cancelling.id, action: "cancel" });
            toast.success(t("prices.cancelled"));
            setCancelling(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}

export function PriceAgreementSheet({
  customer,
  onClose,
}: {
  customer?: { id: string; name: string };
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/sales");
  const showError = useSalErrorToast();
  const today = useToday();
  const create = useCreatePriceAgreement();
  const [values, setValues] = useState({ customer_id: customer?.id ?? "", item_id: "", agreed_price: "", valid_from: today, valid_to: "" });
  const [labels, setLabels] = useState({ customer: customer?.name ?? "", item: "" });
  const [tried, setTried] = useState(false);
  const problems = priceAgreementProblems(values);
  const shown = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const current = useResolvePrice({ customer_id: values.customer_id, item_id: values.item_id });
  const currentPrice = current.data?.price ?? current.data?.agreed_price ?? null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("prices.newTitle")}
      description={t("prices.formHint")}
      submitLabel={t("common.save")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.item_id || values.agreed_price)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const row = await create.mutateAsync({ customer_id: values.customer_id, item_id: values.item_id, agreed_price: amountOf(values.agreed_price), valid_from: values.valid_from, ...(values.valid_to ? { valid_to: values.valid_to } : {}) });

          toast.success(row?.status === "pending_approval" ? t("prices.createdPending") : t("prices.created"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="pa-customer" label={t("fields.customer")} required error={shown("customer_id")}>
        <SalCustomerPicker
          id="pa-customer"
          value={values.customer_id}
          selectedLabel={labels.customer || undefined}
          disabled={Boolean(customer)}
          invalid={Boolean(shown("customer_id"))}
          onPick={(picked) => {
            setLabels({ ...labels, customer: picked?.name ?? "" });
            setValues({ ...values, customer_id: picked?.id ?? "" });
          }}
        />
      </FormField>
      <FormField id="pa-item" label={t("fields.item")} required error={shown("item_id")}>
        <SaleItemPicker
          id="pa-item"
          value={values.item_id}
          selectedLabel={labels.item || undefined}
          invalid={Boolean(shown("item_id"))}
          onPick={(item) => {
            setLabels({ ...labels, item: item?.name ?? "" });
            setValues({ ...values, item_id: item?.id ?? "" });
          }}
        />
      </FormField>
      {values.customer_id && values.item_id && (
        <p className="type-caption text-fg-secondary">
          {t("prices.currentPrice")} {currentPrice != null ? <Money value={currentPrice} className="font-semibold text-fg" /> : "—"}
        </p>
      )}
      <FormField id="pa-price" label={t("fields.agreedPrice")} required error={shown("agreed_price")}>
        <Input id="pa-price" inputMode="decimal" dir="ltr" value={values.agreed_price} onChange={(event) => setValues({ ...values, agreed_price: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="pa-from" label={t("fields.validFrom")} required error={shown("valid_from")}>
          <Input id="pa-from" type="date" dir="ltr" value={values.valid_from} onChange={(event) => setValues({ ...values, valid_from: event.target.value })} />
        </FormField>
        <FormField id="pa-to" label={t("fields.validTo")} description={t("prices.toHint")} error={shown("valid_to")}>
          <Input id="pa-to" type="date" dir="ltr" min={values.valid_from || undefined} value={values.valid_to} onChange={(event) => setValues({ ...values, valid_to: event.target.value })} />
        </FormField>
      </div>
    </FormSheet>
  );
}

/*
 * ==========================================
 * PRICE AGREEMENTS — /sales/price-agreements (§8)
 * ==========================================
 *
 * A customer's agreed price for an item over a
 * period; empty line prices on invoices take
 * it first. Overlaps are refused.
 */
export function PriceAgreementsPage() {
  const { t } = useTranslation("restaurant/sales");
  const canManage = useCan(SAL.priceManage);
  const list = useListUrlState(["status"]);
  const [creating, setCreating] = useState(false);
  const query = usePriceAgreements({ status: list.filters.status, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("prices.title")}
        description={t("prices.description")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("prices.add")}
            </Button>
          ) : undefined
        }
        filters={<StatusSelect label={t("fields.status")} statuses={PRICE_AGREEMENT_STATUSES} value={list.filters.status} onChange={(value) => list.setFilter("status", value)} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.filters.status)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Tags aria-hidden="true" className="size-6" />, title: t("prices.empty"), description: t("prices.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <PriceAgreementsTable rows={rows} />
      </ListPageTemplate>

      {creating && <PriceAgreementSheet onClose={() => setCreating(false)} />}
    </>
  );
}
