import type {
  ReactNode,
} from "react";

import {
  AlertTriangle,
  CheckCircle2,
  CircleSlash,
  Info,
  XCircle,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Switch,
} from "@onsetway/ui";

import {
  CHECK_TONE,
  type CheckItem,
  type CheckStatus,
} from "./geo-logic";

/*
 * ==========================================
 * GEO MARKETING — SHARED PIECES
 * ==========================================
 */
export function SwitchRow({
  label,
  hint,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
      <span className="min-w-0">
        <span className="block font-medium">{label}</span>
        {hint && <span className="block type-caption text-fg-secondary">{hint}</span>}
      </span>
      <Switch checked={checked} disabled={disabled} onCheckedChange={onChange} />
    </label>
  );
}

const CHECK_ICON: Record<CheckStatus, ReactNode> = {
  pass: <CheckCircle2 aria-hidden="true" className="size-4 text-success" />,
  warn: <AlertTriangle aria-hidden="true" className="size-4 text-warning" />,
  fail: <XCircle aria-hidden="true" className="size-4 text-danger" />,
  skip: <CircleSlash aria-hidden="true" className="size-4 text-fg-muted" />,
  info: <Info aria-hidden="true" className="size-4 text-info" />,
};

/*
 * A readiness check list: the server's own words
 * (Arabic / English), one line per check.
 */
export function CheckList({
  items,
}: {
  items: CheckItem[];
}) {
  const { t } = useTranslation("restaurant/marketing");

  if (items.length === 0) return <p className="type-caption text-fg-secondary">{t("geo.readiness.noChecks")}</p>;

  return (
    <ul className="divide-y divide-border">
      {items.map((item) => (
        <li key={item.key} className="flex items-start gap-3 py-2.5">
          <span className="mt-0.5 shrink-0">{CHECK_ICON[item.status]}</span>
          <span className="min-w-0 flex-1">
            <span className="block type-body-sm text-fg">{item.message || t(`geo.readiness.statuses.${item.status}`)}</span>
            {item.detail && <span className="block break-words type-caption text-fg-secondary">{item.detail}</span>}
          </span>
          <span className="flex shrink-0 flex-wrap justify-end gap-1">
            {item.blocking && item.status === "fail" && <Badge variant="danger">{t("geo.readiness.blocking")}</Badge>}
            <Badge variant={CHECK_TONE[item.status]}>{t(`geo.readiness.statuses.${item.status}`)}</Badge>
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ModeBadge({
  mode,
}: {
  mode: string | null | undefined;
}) {
  const { t } = useTranslation("restaurant/marketing");

  if (mode !== "real" && mode !== "mock") return <Badge variant="neutral">{t("geo.wallet.modes.off")}</Badge>;

  return <Badge variant={mode === "real" ? "success" : "warning"}>{t(`geo.wallet.modes.${mode}`)}</Badge>;
}
