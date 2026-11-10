import {
  useState,
  type ReactNode,
} from "react";

import {
  BookOpenText,
} from "lucide-react";

import {
  Link,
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
  FormField,
  Input,
  Select,
  Textarea,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ACC,
} from "../accounting/accounting-permissions";

import {
  useBankAccountNames,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  bankAccountLabel,
  reasonProblem,
  type Tone,
} from "./banking.logic";

/*
 * ==========================================
 * BANKING — SHARED PIECES
 * ==========================================
 */
export function BankAccountSelect({
  value,
  onChange,
  withAll = false,
  activeOnly = false,
  invalid,
}: {
  value: string;
  onChange: (id: string) => void;
  withAll?: boolean;
  activeOnly?: boolean;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/banking");
  const { accounts } = useBankAccountNames();
  const rows = activeOnly ? accounts.filter((row) => row.is_active !== false || row.id === value) : accounts;

  return (
    <Select
      aria-label={t("common.bankAccount")}
      dir={i18n.dir()}
      value={value || (withAll ? "all" : "")}
      isInvalid={invalid}
      placeholder={t("common.chooseBankAccount")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={[...(withAll ? [{ value: "all", label: t("common.allBankAccounts") }] : []), ...rows.map((row) => ({ value: row.id, label: bankAccountLabel(row) }))]}
    />
  );
}

export function FilterBox({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return <div className={`w-full ${wide ? "sm:max-w-xs" : "sm:max-w-[12rem]"}`}>{children}</div>;
}

export function DayFilter({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="w-full sm:w-44">
      <Input id={id} type="date" aria-label={label} title={label} dir="ltr" value={value} onChange={(event) => onChange(event.target.value)} />
    </div>
  );
}

export function ToneBadge({
  tone,
  children,
}: {
  tone: Tone | undefined;
  children: ReactNode;
}) {
  return <Badge variant={tone ?? "neutral"}>{children}</Badge>;
}

/*
 * A label and a value in a summary grid.
 */
export function Fact({
  label,
  value,
}: {
  label: string;
  value: ReactNode;
}) {
  return (
    <div className="min-w-0">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="type-body-sm font-medium text-fg">{value ?? "—"}</dd>
    </div>
  );
}

/*
 * The journal entry a write posted — a link
 * for those who can open entries.
 */
export function EntryLink({
  id,
  label,
}: {
  id: string | null | undefined;
  label?: string;
}) {
  const { t } = useTranslation("restaurant/banking");
  const canOpen = useCan(ACC.entryView);

  if (!id) return <span className="text-fg-muted">—</span>;
  if (!canOpen) return <span>{t("common.posted")}</span>;

  return (
    <Link to={`/accounting/journal-entries/${id}`} className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
      <BookOpenText aria-hidden="true" className="size-4" />
      {label ?? t("common.openEntry")}
    </Link>
  );
}

export function TableLink({
  to,
  children,
}: {
  to: string;
  children: ReactNode;
}) {
  return (
    <Link to={to} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
      {children}
    </Link>
  );
}

/*
 * Ask for a reason (3–500 letters), then run.
 */
export function ReasonSheet({
  title,
  description,
  label,
  submitLabel,
  destructive = false,
  extra,
  onSubmit,
  onClose,
}: {
  title: string;
  description?: string;
  label: string;
  submitLabel: string;
  destructive?: boolean;
  extra?: ReactNode;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/banking");
  const showError = useBankingErrorToast();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = reasonProblem(reason);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={title}
      description={description}
      submitLabel={submitLabel}
      submitVariant={destructive ? "destructive" : "primary"}
      isSubmitting={busy}
      isDirty={Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        setBusy(true);

        try {
          await onSubmit(reason.trim());
          onClose();
        } catch (error) {
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      {extra}
      <FormField id="bnk-reason" label={label} required error={tried && problem ? t(problem, { min: 3, max: 500 }) : undefined}>
        <Textarea id="bnk-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
