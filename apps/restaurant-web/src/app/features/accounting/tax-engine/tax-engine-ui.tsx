import {
  useState,
  type ReactNode,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  FormField,
  Select,
  Textarea,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  reasonProblem,
} from "./tax-engine-logic";

import {
  useTx,
} from "./tax-engine-hooks";

/*
 * ==========================================
 * TAX ENGINE — SHARED PIECES
 * ==========================================
 */
export function Fact({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="type-body-sm font-medium text-fg">{value ?? "—"}</dd>
    </div>
  );
}

export function Panel({ title, action, children }: { title: ReactNode; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="overflow-x-auto rounded-card border border-border bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="type-body-sm font-semibold text-fg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="px-4 py-6 type-body-sm text-fg-secondary">{children}</p>;
}

/*
 * The user's branches by name (never an id);
 * "" = all.
 */
export function BranchSelect({ value, onChange, withAll = true, label }: { value: string; onChange: (id: string) => void; withAll?: boolean; label: string }) {
  const { branches } = useBranchContext();

  return (
    <Select
      aria-label={label}
      dir={i18n.dir()}
      value={value || (withAll ? "all" : "")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={[...(withAll ? [{ value: "all", label }] : []), ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
    />
  );
}

/*
 * Ask for a reason (3–500 letters), then run.
 */
export function ReasonSheet({ title, description, submitLabel, destructive = false, onSubmit, onClose }: { title: string; description?: string; submitLabel: string; destructive?: boolean; onSubmit: (reason: string) => Promise<void>; onClose: () => void }) {
  const t = useTx();
  const showError = useAccountingErrorToast();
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
      <FormField id="tax-reason" label={t("taxEngine.reason")} required error={tried && problem ? t(problem, { min: 3, max: 500 }) : undefined}>
        <Textarea id="tax-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
