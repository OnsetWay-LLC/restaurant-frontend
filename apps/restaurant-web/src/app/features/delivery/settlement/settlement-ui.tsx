import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import type {
  UseQueryResult,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  ErrorState,
  FormField,
  Select,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useProviders,
} from "../providers/providers.queries";

import type {
  Box,
} from "../platform-orders/po-logic";

import {
  columnsOf,
} from "./settlement-logic";

import {
  useCellText,
  useFieldLabel,
} from "./settlement-hooks";

/*
 * ==========================================
 * SETTLEMENT — shared pieces
 * ==========================================
 */
export function ProviderSelect({
  id,
  value,
  onChange,
  allowAll = false,
  className = "gap-1 sm:w-60",
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  allowAll?: boolean;
  className?: string;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const providers = useProviders({ status: "all", page: 1, limit: 100 });
  const options = (providers.data?.items ?? []).map((entry) => ({ value: entry.id, label: entry.name }));

  return (
    <FormField id={id} label={t("settlement.fields.provider")} className={className} required={!allowAll}>
      <Select
        aria-label={t("settlement.fields.provider")}
        dir={i18n.dir()}
        value={allowAll ? value || "all" : value}
        onValueChange={(next) => onChange(next === "all" ? "" : next)}
        placeholder={t("settlement.pickProvider")}
        options={allowAll ? [{ value: "all", label: t("settlement.allProviders") }, ...options] : options}
      />
    </FormField>
  );
}

export function BranchSelect({
  id,
  value,
  onChange,
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const { branches } = useBranchContext();

  return (
    <FormField id={id} label={t("settlement.fields.branch")} required>
      <Select
        aria-label={t("settlement.fields.branch")}
        dir={i18n.dir()}
        value={value}
        onValueChange={onChange}
        placeholder={t("settlement.pickBranch")}
        options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
      />
    </FormField>
  );
}

/*
 * Loading / error / empty around a read.
 */
export function Loaded({
  query,
  isEmpty,
  empty,
  children,
}: {
  query: UseQueryResult<unknown>;
  isEmpty: boolean;
  empty: { icon?: ReactNode; title: string; description?: string };
  children: ReactNode;
}) {
  const { t } = useTranslation("restaurant/delivery");

  if (query.isPending) return <Skeleton className="h-48 w-full" />;
  if (query.isError) return <ErrorState title={t("settlement.loadError")} onRetry={() => void query.refetch()} retryLabel={t("common.retry")} />;
  if (isEmpty) return <EmptyState icon={empty.icon} title={empty.title} description={empty.description} />;

  return <>{children}</>;
}

/*
 * A table of whatever the reply holds (report
 * rows, previews); ids are never shown.
 */
export function GenericTable({
  rows,
  emptyLabel,
}: {
  rows: Box[];
  emptyLabel: string;
}) {
  const label = useFieldLabel();
  const text = useCellText();
  const columns = columnsOf(rows);

  if (!rows.length || !columns.length) return <p className="type-body-sm text-fg-muted">{emptyLabel}</p>;

  return (
    <>
      <div className="hidden overflow-x-auto rounded-card border border-border md:block">
        <table className="w-full type-body-sm">
          <thead className="bg-surface-muted text-fg-secondary">
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col" className="px-3 py-2 text-start font-medium">{label(column)}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-table-divider">
            {rows.map((row, index) => (
              <tr key={String(row.id ?? index)}>
                {columns.map((column) => (
                  <td key={column} className="px-3 py-2 text-fg"><bdi>{text(column, row[column])}</bdi></td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="space-y-2 md:hidden">
        {rows.map((row, index) => (
          <li key={String(row.id ?? index)} className="rounded-card border border-border bg-surface p-3">
            <dl className="grid grid-cols-2 gap-x-3 gap-y-1 type-caption">
              {columns.map((column) => (
                <div key={column} className="contents">
                  <dt className="text-fg-muted">{label(column)}</dt>
                  <dd className="text-end text-fg"><bdi>{text(column, row[column])}</bdi></dd>
                </div>
              ))}
            </dl>
          </li>
        ))}
      </ul>
    </>
  );
}

export function Totals({
  pairs,
}: {
  pairs: [string, unknown][];
}) {
  const label = useFieldLabel();
  const text = useCellText();

  if (!pairs.length) return null;

  return (
    <DescriptionList columns={2}>
      {pairs.map(([key, value]) => (
        <DescriptionItem key={key} label={label(key)} value={text(key, value)} />
      ))}
    </DescriptionList>
  );
}

/*
 * A confirmation that needs a reason.
 */
export function ReasonDialog({
  title,
  description,
  confirmLabel,
  destructive = false,
  reasonRequired = true,
  onConfirm,
  onClose,
  doneLabel,
  children,
}: {
  title: string;
  description: string;
  confirmLabel: string;
  destructive?: boolean;
  reasonRequired?: boolean;
  onConfirm: (reason: string) => Promise<unknown>;
  onClose: () => void;
  doneLabel: string;
  children?: ReactNode;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const [reason, setReason] = useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={title}
      description={description}
      cancelLabel={t("common.cancel")}
      confirmLabel={confirmLabel}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={destructive ? "destructive" : "primary"}
      confirmDisabled={reasonRequired && !reason.trim()}
      onConfirm={async () => {
        await onConfirm(reason.trim());
        toast.success(doneLabel);
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        {children}
        <FormField id="settlement-reason" label={t("settlement.reason")} required={reasonRequired}>
          <Textarea id="settlement-reason" rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

export function Period({
  from,
  to,
}: {
  from: string | null;
  to: string | null;
}) {
  const locale = i18n.resolvedLanguage ?? "en";

  if (!from && !to) return <span>—</span>;

  return (
    <span>
      <bdi>{from ? formatDay(from, locale) : "…"}</bdi>
      {i18n.dir() === "rtl" ? " ← " : " → "}
      <bdi>{to ? formatDay(to, locale) : "…"}</bdi>
    </span>
  );
}
