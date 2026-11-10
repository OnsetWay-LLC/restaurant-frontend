import {
  useState,
  type ReactNode,
} from "react";

import {
  Copy,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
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
  FormSheet,
} from "../../templates/FormSheet";

import {
  useConfigNames,
} from "./payments-api";

import type {
  Tone,
} from "./payments.logic";

/*
 * ==========================================
 * PAYMENTS — SHARED PIECES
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

export function Card({
  title,
  description,
  aside,
  children,
}: {
  title: string;
  description?: string;
  aside?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="space-y-4 rounded-card border border-border bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h2 className="type-body font-semibold text-fg">{title}</h2>
          {description && <p className="type-caption text-fg-secondary">{description}</p>}
        </div>
        {aside}
      </div>
      {children}
    </section>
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
 * A value to paste elsewhere (webhook path,
 * bridge address, one-time token).
 */
export function CopyField({
  value,
  mono = true,
}: {
  value: string;
  mono?: boolean;
}) {
  const { t } = useTranslation("restaurant/payments");

  return (
    <div className="flex items-center gap-2 rounded-control border border-border bg-surface-muted p-2 ps-3">
      <bdi dir="ltr" className={`min-w-0 flex-1 break-all text-fg type-body-sm ${mono ? "font-mono" : ""}`}>
        {value}
      </bdi>
      <IconButton
        variant="ghost"
        aria-label={t("common.copy")}
        icon={<Copy />}
        onClick={() => {
          void navigator.clipboard?.writeText(value).then(
            () => toast.success(t("common.copied")),
            () => undefined,
          );
        }}
      />
    </div>
  );
}

export function BranchSelect({
  value,
  onChange,
  withAll = false,
  allLabel,
  invalid,
}: {
  value: string;
  onChange: (id: string) => void;
  withAll?: boolean;
  allLabel?: string;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/payments");
  const { branches } = useBranchContext();

  return (
    <Select
      aria-label={t("common.branch")}
      dir={i18n.dir()}
      value={value || (withAll ? "all" : "")}
      isInvalid={invalid}
      placeholder={t("common.chooseBranch")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={[...(withAll ? [{ value: "all", label: allLabel ?? t("common.allBranches") }] : []), ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
    />
  );
}

export function ConfigSelect({
  value,
  onChange,
  withAll = false,
  invalid,
}: {
  value: string;
  onChange: (id: string) => void;
  withAll?: boolean;
  invalid?: boolean;
}) {
  const { t } = useTranslation("restaurant/payments");
  const { configs } = useConfigNames();

  return (
    <Select
      aria-label={t("common.provider")}
      dir={i18n.dir()}
      value={value || (withAll ? "all" : "")}
      isInvalid={invalid}
      placeholder={t("common.chooseProvider")}
      onValueChange={(next) => onChange(next === "all" ? "" : next)}
      options={[...(withAll ? [{ value: "all", label: t("common.allProviders") }] : []), ...configs.map((row) => ({ value: row.id, label: row.display_name }))]}
    />
  );
}

/*
 * Raw JSON (a dry-run request, a reply body).
 * The server masks secrets (••••).
 */
export function JsonBlock({
  value,
}: {
  value: unknown;
}) {
  if (value === undefined || value === null || value === "") return <p className="type-body-sm text-fg-muted">—</p>;

  return (
    <pre dir="ltr" className="max-h-80 overflow-auto rounded-control border border-border bg-surface-muted p-3 text-start font-mono text-xs text-fg">
      {typeof value === "string" ? value : JSON.stringify(value, null, 2)}
    </pre>
  );
}

/*
 * One text to write, then run (note / reason).
 */
export function TextSheet({
  title,
  description,
  label,
  submitLabel,
  initial = "",
  min = 3,
  max = 500,
  required = true,
  destructive = false,
  notice,
  onSubmit,
  onClose,
}: {
  title: string;
  description?: string;
  label: string;
  submitLabel: string;
  initial?: string;
  min?: number;
  max?: number;
  required?: boolean;
  destructive?: boolean;
  notice?: ReactNode;
  onSubmit: (value: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const [value, setValue] = useState(initial);
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const trimmed = value.trim();
  const problem = !trimmed && !required ? null : trimmed.length < min ? "errors.textShort" : trimmed.length > max ? "errors.textLong" : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={title}
      description={description}
      submitLabel={submitLabel}
      submitVariant={destructive ? "destructive" : "primary"}
      isSubmitting={busy}
      isDirty={value !== initial}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        setBusy(true);

        try {
          await onSubmit(trimmed);
          onClose();
        } catch (error) {
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      {notice}
      <FormField id="pay-text" label={label} required={required} error={tried && problem ? t(problem, { min, max }) : undefined}>
        <Textarea id="pay-text" rows={3} maxLength={max} value={value} onChange={(event) => setValue(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * The only secret ever on screen (§8.1): a
 * scale bridge token, right after create or
 * rotate.
 */
export function OnceSecretSheet({
  title,
  secret,
  address,
  onClose,
}: {
  title: string;
  secret: string | null | undefined;
  address?: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");

  return (
    <FormSheet open onOpenChange={onClose} title={title} submitLabel={t("common.done")} isSubmitting={false} isDirty={false} size="sm" onSubmit={async () => onClose()}>
      <InfoBanner tone="warning" title={t("scales.tokenOnce")} description={t("scales.tokenHint")} />
      {secret ? (
        <FormField id="scale-token" label={t("scales.token")}>
          <CopyField value={secret} />
        </FormField>
      ) : (
        <p className="type-body-sm text-fg-secondary">{t("scales.tokenMissing")}</p>
      )}
      {address && (
        <FormField id="scale-address" label={t("scales.bridgeAddress")} description={t("scales.bridgeAddressHint")}>
          <CopyField value={address} />
        </FormField>
      )}
    </FormSheet>
  );
}
