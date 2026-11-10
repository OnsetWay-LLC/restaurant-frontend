import {
  useState,
  type ReactNode,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Combobox,
  Pagination,
  Select,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  useCustomerList,
  type CustomerRow,
} from "./crm-common";

import {
  HEALTH_TONE,
  isMaskedPhone,
  searchTerm,
  type Health,
} from "./crm-logic";

/*
 * ==========================================
 * CRM — SHARED PIECES
 * ==========================================
 */
export interface PickedCustomer {
  id: string;
  name: string;
  phone: string | null;
}

/*
 * Find a customer by name or part of the phone
 * (GET /customers?q=). Anonymized and merged
 * profiles can't be picked.
 */
export function CustomerPicker({
  id,
  value,
  selectedLabel,
  onPick,
  exclude,
  invalid,
  label,
}: {
  id: string;
  value: string;
  selectedLabel?: string;
  onPick: (customer: PickedCustomer | null) => void;
  exclude?: string;
  invalid?: boolean;
  label?: string;
}) {
  const { t } = useTranslation("restaurant/crm");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const query = useCustomerList({ q: searchTerm(term) || undefined, limit: 20 });
  const rows = (query.data?.items ?? []).filter((row) => !row.anonymized_at && !row.merged_into && row.id !== exclude);

  return (
    <Combobox
      id={id}
      aria-label={label ?? t("picker.label")}
      value={value}
      isInvalid={invalid}
      selectedLabel={selectedLabel}
      placeholder={t("picker.placeholder")}
      emptyLabel={t("picker.empty")}
      isLoading={query.isFetching}
      onQueryChange={setSearch}
      onValueChange={(next) => {
        const row = rows.find((item) => item.id === next);

        onPick(row ? { id: row.id, name: row.name, phone: isMaskedPhone(row.phone) ? null : row.phone } : null);
      }}
      options={rows.map((row) => ({ value: row.id, label: row.name, description: isMaskedPhone(row.phone) ? undefined : row.phone }))}
    />
  );
}

export function HealthBadge({
  code,
}: {
  code: Health | null | undefined;
}) {
  const { t } = useTranslation("restaurant/crm");

  if (!code) return null;

  return <Badge variant={HEALTH_TONE[code]}>{t(`health.${code}`)}</Badge>;
}

/*
 * A name that links to the profile. Anonymized
 * profiles read "Anonymized customer".
 */
export function CustomerLink({
  row,
}: {
  row: Pick<CustomerRow, "id" | "name" | "anonymized_at">;
}) {
  const { t } = useTranslation("restaurant/crm");

  return (
    <Link
      to={`/crm/customers/${row.id}`}
      className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"
    >
      <bdi>{row.anonymized_at ? t("customers.anonymizedName") : row.name}</bdi>
    </Link>
  );
}

export function PhoneText({
  phone,
}: {
  phone: string | null | undefined;
}) {
  if (isMaskedPhone(phone)) return <span className="text-fg-secondary">—</span>;

  return (
    <bdi
      dir="ltr"
      className="tabular-nums"
    >
      {phone}
    </bdi>
  );
}

/*
 * Pager under a tab's table (hidden on one page).
 */
export function TablePager({
  page,
  total,
  limit,
  onPage,
}: {
  page: number;
  total: number;
  limit: number;
  onPage: (page: number) => void;
}) {
  const { t } = useTranslation("common");
  const count = pageCount(total, limit);

  if (count <= 1) return null;

  return (
    <div className="flex justify-center">
      <Pagination
        page={page}
        pageCount={count}
        onPageChange={onPage}
        previousLabel={t("composite.previous")}
        nextLabel={t("composite.next")}
        statusLabel={t("composite.paginationStatus", { page, pageCount: count })}
        getPageLabel={(value) => t("composite.goToPage", { page: value })}
        ariaLabel={t("composite.paginationStatus", { page, pageCount: count })}
      />
    </div>
  );
}

/*
 * Branch picker inside a form (no "all").
 */
export function BranchField({
  id,
  value,
  onChange,
  invalid,
  label,
}: {
  id?: string;
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  label: string;
}) {
  const { t } = useTranslation("restaurant/crm");
  const { branches } = useBranchContext();

  return (
    <Select
      aria-label={label}
      name={id}
      dir={i18n.dir()}
      value={value || undefined}
      isInvalid={invalid}
      placeholder={t("common.chooseBranch")}
      onValueChange={onChange}
      options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
    />
  );
}

/*
 * A table that scrolls sideways on a phone.
 */
export function TableScroll({
  children,
}: {
  children: ReactNode;
}) {
  return <div className="overflow-x-auto rounded-card border border-border bg-surface">{children}</div>;
}

export function EmptyLine({
  children,
}: {
  children: ReactNode;
}) {
  return <p className="rounded-card border border-dashed border-border p-6 text-center type-body-sm text-fg-secondary">{children}</p>;
}
