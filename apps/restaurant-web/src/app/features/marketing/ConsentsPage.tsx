import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  PageHeader,
} from "@onsetway/ui";

import {
  CRM,
} from "../crm/crm-common";

import {
  ConsentPanel,
} from "./ConsentPanel";

import {
  CustomerPicker,
  EmptyLine,
  type PickedCustomer,
} from "./marketing-ui";

/*
 * ==========================================
 * CONSENTS — /marketing/consents (MKT §4)
 * ==========================================
 *
 * Find the customer, then see and change their
 * marketing consent per channel.
 */
export function ConsentsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const canFind = useCan(CRM.customerView);
  const [picked, setPicked] = useState<PickedCustomer | null>(null);

  return (
    <section className="space-y-5">
      <PageHeader title={t("consents.title")} description={t("consents.description")} />
      {canFind ? (
        <FormField id="mkt-consent-customer" label={t("consents.customer")}>
          <div className="max-w-md">
            <CustomerPicker id="mkt-consent-customer" value={picked?.id ?? ""} selectedLabel={picked?.name} onPick={setPicked} label={t("consents.customer")} />
          </div>
        </FormField>
      ) : (
        <EmptyLine>{t("consents.needCustomers")}</EmptyLine>
      )}
      {picked ? <ConsentPanel key={picked.id} customerId={picked.id} /> : canFind ? <EmptyLine>{t("consents.pickFirst")}</EmptyLine> : null}
    </section>
  );
}
