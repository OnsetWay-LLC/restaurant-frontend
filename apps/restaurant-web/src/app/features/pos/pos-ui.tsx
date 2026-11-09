import {
  useState,
  type ReactNode,
} from "react";

import {
  Copy,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useStaff,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  reasonProblem,
} from "./pos-logic";

/*
 * ==========================================
 * POS — SHARED PIECES
 * ==========================================
 */
export function BranchSelect({
  value,
  onChange,
  withAll = false,
}: {
  value: string;
  onChange: (id: string) => void;
  withAll?: boolean;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { branches } = useBranchContext();

  return (
    <div className="w-full sm:max-w-xs">
      <Select
        aria-label={t("common.branch")}
        dir={i18n.dir()}
        value={value || (withAll ? "all" : "")}
        onValueChange={(next) => onChange(next === "all" ? "" : next)}
        options={[...(withAll ? [{ value: "all", label: t("common.allBranches") }] : []), ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
      />
    </div>
  );
}

export function DayInput({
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

/*
 * Pick a member of staff by name (never by id).
 */
export function StaffPicker({
  id,
  value,
  onChange,
  invalid,
  exclude,
}: {
  id: string;
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  exclude?: string | null;
}) {
  const { t } = useTranslation("restaurant/pos");
  const [search, setSearch] = useState("");
  const term = useDebouncedValue(search);
  const staff = useStaff(term);

  return (
    <Combobox
      id={id}
      aria-label={t("common.staff")}
      value={value}
      isInvalid={invalid}
      selectedLabel={value ? staff.nameOf(value) : undefined}
      placeholder={t("common.chooseStaff")}
      emptyLabel={t("common.noStaff")}
      isLoading={staff.query.isFetching}
      onQueryChange={setSearch}
      onValueChange={onChange}
      options={staff.items.filter((user) => user.id !== exclude && user.status === "active").map((user) => ({ value: user.id, label: user.fullName || user.username }))}
    />
  );
}

/*
 * A secret shown once (a device token, a remote
 * approval code), with a copy button.
 */
export function OneTimeSecret({
  value,
  large = false,
}: {
  value: string;
  large?: boolean;
}) {
  const { t } = useTranslation("restaurant/pos");

  return (
    <div className="flex items-center gap-2 rounded-control border border-border bg-surface-muted p-3">
      <bdi dir="ltr" className={`min-w-0 flex-1 break-all font-mono text-fg ${large ? "text-center text-3xl font-bold tracking-[0.3em]" : "type-body-sm"}`}>
        {value}
      </bdi>
      <IconButton
        variant="ghost"
        aria-label={t("common.copy")}
        icon={<Copy />}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(() => toast.success(t("common.copied")));
        }}
      />
    </div>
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
  min = 3,
  max = 500,
  destructive = false,
  onSubmit,
  onClose,
}: {
  title: string;
  description?: string;
  label: string;
  submitLabel: string;
  min?: number;
  max?: number;
  destructive?: boolean;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = reasonProblem(reason, min, max);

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
      <FormField id="pos-reason" label={label} required error={tried && problem ? t(problem, { min, max }) : undefined}>
        <Textarea id="pos-reason" rows={3} maxLength={max} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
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
 * How the POS devices sign staff in, in three
 * steps (shown on the devices and PINs pages).
 */
export function PosHowItWorks() {
  const { t } = useTranslation("restaurant/pos");

  return (
    <InfoBanner
      tone="neutral"
      title={t("howItWorks.title")}
      description={
        <span className="mt-1 block space-y-1">
          {(["step1", "step2", "step3"] as const).map((step, index) => (
            <span key={step} className="flex gap-2">
              <span className="font-semibold tabular-nums text-fg">{(index + 1).toLocaleString(i18n.resolvedLanguage)}.</span>
              <span>{t(`howItWorks.${step}`)}</span>
            </span>
          ))}
        </span>
      }
    />
  );
}
