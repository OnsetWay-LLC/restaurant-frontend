import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Combobox,
  FormField,
  Input,
  PageHeader,
  Skeleton,
  StatTile,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  CreditCard,
  Scale,
  Wallet,
} from "lucide-react";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  useMoney,
} from "../../lib/money";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useCreditLimit,
  useCustomers,
  useSaveCreditLimit,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  amountProblem,
  toNumber,
  type CustomerOption,
} from "./pos-logic";

import type {
  CreditLimit,
} from "./pos-types";

function LimitCard({
  customer,
  data,
}: {
  customer: CustomerOption;
  data: CreditLimit;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const save = useSaveCreditLimit();
  const initial = data.credit_limit === null ? "" : String(Number(data.credit_limit));
  const [limit, setLimit] = useState(initial);
  const [active, setActive] = useState(data.credit_limit === null ? true : data.is_active);
  const [tried, setTried] = useState(false);
  const problem = amountProblem(limit);
  const dirty = limit !== initial || active !== (data.credit_limit === null ? true : data.is_active);

  return (
    <>
      <LeavePageGuard when={dirty} />
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={<CreditCard aria-hidden="true" className="size-5" />} label={t("credit.limit")} value={data.credit_limit === null ? t("credit.noLimit") : format(data.credit_limit)} />
        <StatTile icon={<Scale aria-hidden="true" className="size-5" />} label={t("credit.openBalance")} value={format(data.open_balance)} tone={Number(data.open_balance) > 0 ? "warning" : "neutral"} />
        <StatTile icon={<Wallet aria-hidden="true" className="size-5" />} label={t("credit.available")} value={data.available === null ? "—" : format(data.available)} tone={data.available !== null && Number(data.available) <= 0 ? "danger" : "success"} />
      </div>
      <Card title={t("credit.editTitle", { name: customer.name })} description={t("credit.editHint")} aside={data.credit_limit !== null ? <Badge variant={data.is_active ? "success" : "neutral"}>{t(data.is_active ? "credit.active" : "credit.stopped")}</Badge> : undefined}>
        <FormField id="credit-limit" label={t("credit.limit")} required error={tried && problem ? t("errors.amount") : undefined}>
          <Input id="credit-limit" inputMode="decimal" dir="ltr" value={limit} onChange={(event) => setLimit(event.target.value)} />
        </FormField>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("credit.allow")}
            <span className="block type-caption text-fg-secondary">{t("credit.allowHint")}</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
        <div className="flex justify-end">
          <Button
            disabled={!dirty || save.isPending}
            onClick={() => {
              setTried(true);

              if (problem) return;

              void save
                .mutateAsync({ customerId: customer.id, body: { credit_limit: toNumber(limit), is_active: active } })
                .then(() => toast.success(t("credit.saved")))
                .catch(showError);
            }}
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </Card>
    </>
  );
}

/*
 * ==========================================
 * CREDIT LIMITS — /pos/credit-limits (POS §6.4)
 * ==========================================
 *
 * How much a customer may buy on account. Above
 * it, the POS asks for a manager's approval.
 */
export function CreditLimitsPage() {
  const { t } = useTranslation("restaurant/pos");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const customers = useCustomers(term);
  const [customer, setCustomer] = useState<CustomerOption | null>(null);
  const limit = useCreditLimit(customer?.id ?? "");

  return (
    <section className="space-y-5">
      <PageHeader title={t("credit.title")} description={t("credit.description")} />
      <div className="w-full sm:max-w-md">
        <FormField id="credit-customer" label={t("credit.customer")}>
          <Combobox
            id="credit-customer"
            aria-label={t("credit.customer")}
            value={customer?.id ?? ""}
            selectedLabel={customer?.name}
            placeholder={t("credit.chooseCustomer")}
            emptyLabel={t("credit.noCustomers")}
            isLoading={customers.isFetching}
            onQueryChange={setSearch}
            onValueChange={(id) => setCustomer((customers.data ?? []).find((row) => row.id === id) ?? null)}
            options={(customers.data ?? []).map((row) => ({ value: row.id, label: row.name, description: row.phone ?? undefined }))}
          />
        </FormField>
      </div>
      {!customer ? (
        <p className="type-body-sm text-fg-secondary">{t("credit.pick")}</p>
      ) : limit.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : limit.isError ? (
        <QueryErrorState error={limit.error} onRetry={() => void limit.refetch()} />
      ) : limit.data && !limit.isPlaceholderData ? (
        <LimitCard key={customer.id} customer={customer} data={limit.data} />
      ) : null}
    </section>
  );
}
