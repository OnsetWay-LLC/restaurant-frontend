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
  Select,
  Textarea,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ACC,
} from "./accounting-permissions";

import {
  reasonProblem,
  type Tone,
} from "./n7-common";

import {
  useN7ErrorToast,
} from "./n7-errors";

/*
 * ==========================================
 * N7_ACC — SHARED PIECES
 * ==========================================
 */
export function ToneBadge({
  tone,
  children,
}: {
  tone: Tone | undefined;
  children: ReactNode;
}) {
  return <Badge variant={tone ?? "neutral"}>{children}</Badge>;
}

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

export function FilterBox({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return <div className={`w-full ${wide ? "sm:max-w-xs" : "sm:max-w-[12rem]"}`}>{children}</div>;
}

/*
 * The journal entry a write posted — a link
 * for those who can open entries. The entry
 * number is shown as the server sends it (it
 * has more than one format).
 */
export function EntryLink({
  id,
  number,
}: {
  id: string | null | undefined;
  number?: string | null;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const canOpen = useCan(ACC.entryView);

  if (!id) return <span className="text-fg-muted">—</span>;

  const label = number ? <bdi dir="ltr">{number}</bdi> : t("n7.openEntry");

  if (!canOpen) return <span>{label}</span>;

  return (
    <Link to={`/accounting/journal-entries/${id}`} className="inline-flex items-center gap-1 font-medium text-primary underline-offset-4 hover:underline focus-visible:underline">
      <BookOpenText aria-hidden="true" className="size-4" />
      {label}
    </Link>
  );
}

export function BranchSelect({
  value,
  onChange,
  allLabel,
  invalid,
}: {
  value: string;
  onChange: (id: string) => void;
  allLabel?: string;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const { branches } = useBranchContext();

  return (
    <Select
      aria-label={t("n7.branch")}
      dir={i18n.dir()}
      value={value || (allLabel ? "all" : "")}
      isInvalid={invalid}
      placeholder={t("n7.chooseBranch")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={[...(allLabel ? [{ value: "all", label: allLabel }] : []), ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
    />
  );
}

/*
 * A note (optional) or a reason (required,
 * 3–500 letters), then run.
 */
export function NoteSheet({
  title,
  description,
  label,
  submitLabel,
  required = false,
  destructive = false,
  extra,
  onSubmit,
  onClose,
}: {
  title: string;
  description?: string;
  label: string;
  submitLabel: string;
  required?: boolean;
  destructive?: boolean;
  extra?: ReactNode;
  onSubmit: (note: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const [note, setNote] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = required ? reasonProblem(note) : note.trim().length > 500 ? "n7.errors.reasonLong" : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={title}
      description={description}
      submitLabel={submitLabel}
      submitVariant={destructive ? "destructive" : "primary"}
      isSubmitting={busy}
      isDirty={Boolean(note)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        setBusy(true);

        try {
          await onSubmit(note.trim());
          onClose();
        } catch (error) {
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      {extra}
      <FormField id="n7-note" label={label} required={required} error={tried && problem ? t(problem, { min: 3, max: 500 }) : undefined}>
        <Textarea id="n7-note" rows={3} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
