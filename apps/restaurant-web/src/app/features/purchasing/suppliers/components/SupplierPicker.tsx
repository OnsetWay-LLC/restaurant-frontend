import {
  useMemo,
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../../../lib/use-debounced-value";

import {
  useSupplier,
  useSuppliers,
} from "../suppliers.queries";

/*
 * ==========================================
 * SUPPLIER PICKER
 * ==========================================
 *
 * GET /purchasing/suppliers?status=active
 * (v1.2 §2.1) searched on the server as
 * people type (name, number, phone, tax
 * number). Stopped / blacklisted suppliers
 * never show up here. A supplier picked
 * before (e.g. opened from its page) stays
 * shown even when it isn't on the first page.
 */
export function SupplierPicker({
  id,
  value,
  onChange,
  onBlur,
  isInvalid,
}: {
  id: string;
  value: string;
  onChange: (supplierId: string) => void;
  onBlur?: () => void;
  isInvalid?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const [
    search,
    setSearch,
  ] =
    useState("");

  const debounced =
    useDebouncedValue(
      search,
      300,
    );

  const query =
    useSuppliers({
      page: 1,
      limit: 20,
      search: debounced,
      status: "active",
    });

  const picked =
    useSupplier(
      value || null,
    );

  const options =
    useMemo(
      () => {
        const rows =
          query.data?.items ?? [];

        const list =
          picked.data &&
          !rows.some(
            (row) =>
              row.id ===
              picked.data.id,
          )
            ? [picked.data, ...rows]
            : rows;

        return list.map(
          (supplier) => ({
            value: supplier.id,
            label: supplier.name,
            keywords: [
              supplier.code,
              supplier.phone ?? "",
              supplier.taxNo ?? "",
            ],
            description: [
              supplier.code,
              supplier.category,
            ]
              .filter(Boolean)
              .join(" · "),
          }),
        );
      },
      [query.data, picked.data],
    );

  return (
    <Combobox
      id={id}
      value={value}
      onValueChange={onChange}
      onBlur={onBlur}
      onQueryChange={setSearch}
      isLoading={query.isFetching}
      loadingLabel={t("picker.loading")}
      isInvalid={isInvalid}
      options={options}
      selectedLabel={picked.data?.name}
      placeholder={t("picker.placeholder")}
      emptyLabel={t("picker.empty")}
    />
  );
}
