import {
  useState,
  type ReactNode,
} from "react";

import {
  Copy,
  KeyRound,
  Printer,
} from "lucide-react";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import type {
  GiftCard,
} from "./loyalty-common";

import {
  CARD_TONE,
  groupCard,
  laterDateProblem,
  lengthProblem,
  maskCard,
  type CardStatus,
} from "./loyalty-logic";

/*
 * ==========================================
 * LOYALTY — SHARED PIECES
 * ==========================================
 */

export function CardStatusBadge({
  status,
}: {
  status: CardStatus;
}) {
  const { t } = useTranslation("restaurant/loyalty");

  return <Badge variant={CARD_TONE[status] ?? "neutral"}>{t(`cards.statuses.${status}`, { defaultValue: t("cards.statuses.other") })}</Badge>;
}

/*
 * The card number as the server masks it, or our
 * own mask (last 4) — never the full number.
 */
export function CardNumber({
  card,
}: {
  card: Pick<GiftCard, "masked_number" | "card_number" | "last4">;
}) {
  const shown = card.masked_number ?? (card.last4 ? `•••• ${card.last4}` : maskCard(card.card_number));

  return (
    <bdi dir="ltr" className="font-mono tabular-nums">
      {shown}
    </bdi>
  );
}

export function ActiveBadge({
  active,
}: {
  active: boolean;
}) {
  const { t } = useTranslation("restaurant/loyalty");

  return <Badge variant={active ? "success" : "neutral"}>{t(active ? "common.active" : "common.inactive")}</Badge>;
}

/*
 * The full number and PIN, shown ONCE after a
 * sale / activation / replacement (§0): print or
 * copy now — the PIN never comes back.
 */
export function OneTimeSecretSheet({
  card,
  pin,
  duplicate,
  onClose,
}: {
  card: GiftCard;
  pin: string | null;
  duplicate?: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const full = card.card_number ? groupCard(card.card_number) : null;

  const copy = (value: string) => {
    void navigator.clipboard?.writeText(value.replace(/\s+/g, "")).then(
      () => toast.success(t("secret.copied")),
      () => undefined,
    );
  };

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("secret.title")}
      description={t("secret.hint")}
      submitLabel={t("secret.done")}
      isSubmitting={false}
      isDirty={false}
      size="sm"
      onSubmit={async () => onClose()}
    >
      {duplicate && <InfoBanner tone="info" title={t("secret.duplicate")} />}
      <div className="space-y-3 rounded-card border border-border bg-surface-muted p-4 print:border-0">
        <div>
          <p className="type-caption text-fg-secondary">{t("secret.number")}</p>
          <div className="flex items-center justify-between gap-2">
            <bdi dir="ltr" className="font-mono text-lg font-semibold tabular-nums text-fg">
              {full ?? maskCard(card.masked_number)}
            </bdi>
            {full && (
              <Button size="sm" variant="ghost" onClick={() => copy(full)} aria-label={t("secret.copyNumber")}>
                <Copy aria-hidden="true" className="size-4" />
              </Button>
            )}
          </div>
        </div>
        {pin ? (
          <div>
            <p className="type-caption text-fg-secondary">{t("secret.pin")}</p>
            <bdi dir="ltr" className="inline-flex items-center gap-2 font-mono text-2xl font-bold tracking-widest text-fg">
              <KeyRound aria-hidden="true" className="size-5 text-brand-primary" />
              {pin}
            </bdi>
          </div>
        ) : (
          <p className="type-caption text-fg-secondary">{t(card.has_pin ? "secret.pinGone" : "secret.noPin")}</p>
        )}
        <dl className="grid grid-cols-2 gap-2 type-body-sm">
          <div>
            <dt className="type-caption text-fg-secondary">{t("cards.balance")}</dt>
            <dd className="font-semibold tabular-nums text-fg">{format(card.balance)}</dd>
          </div>
          <div>
            <dt className="type-caption text-fg-secondary">{t("cards.expires")}</dt>
            <dd className="text-fg">{card.expires_at ? formatDate(card.expires_at, language) : "—"}</dd>
          </div>
        </dl>
      </div>
      <InfoBanner tone="warning" title={t("secret.warning")} />
      <Button variant="outline" onClick={() => window.print()}>
        <Printer aria-hidden="true" className="size-4" />
        {t("secret.print")}
      </Button>
    </FormSheet>
  );
}

/*
 * One reason (3–300 unless told otherwise) and
 * a confirm: block, unblock, void, reject…
 */
export function ReasonSheet({
  title,
  description,
  label,
  submitLabel,
  destructive,
  min = 3,
  max = 300,
  optional,
  extra,
  onSubmit,
  onClose,
}: {
  title: ReactNode;
  description?: ReactNode;
  label: string;
  submitLabel: string;
  destructive?: boolean;
  min?: number;
  max?: number;
  optional?: boolean;
  extra?: ReactNode;
  onSubmit: (reason: string) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const problem = optional && !reason.trim() ? null : reason.trim().length > max ? "errors.tooLong" : lengthProblem(reason, optional ? 0 : min, max);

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
        } finally {
          setBusy(false);
        }
      }}
    >
      {extra}
      <FormField id="loy-reason" label={label} required={!optional} error={tried && problem ? t(problem) : undefined}>
        <Textarea id="loy-reason" rows={3} maxLength={max} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * A new expiry date + reason (lots, gift cards).
 */
export function ExtendSheet({
  title,
  current,
  onSubmit,
  onClose,
}: {
  title: string;
  current: string | null | undefined;
  onSubmit: (body: { new_expires_at: string; reason: string }) => Promise<void>;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const [busy, setBusy] = useState(false);
  const dateProblem = laterDateProblem(date, current);
  const reasonProblem = lengthProblem(reason, 3, 300);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={title}
      description={current ? t("extend.current", { date: formatDate(current, language) }) : undefined}
      submitLabel={t("extend.submit")}
      isSubmitting={busy}
      isDirty={Boolean(date || reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (dateProblem || reasonProblem) return;

        setBusy(true);

        try {
          await onSubmit({ new_expires_at: new Date(`${date}T23:59:59`).toISOString(), reason: reason.trim() });
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="loy-extend-date" label={t("extend.newDate")} required error={tried && dateProblem ? t(dateProblem) : undefined}>
        <Input id="loy-extend-date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
      </FormField>
      <FormField id="loy-extend-reason" label={t("common.reason")} required error={tried && reasonProblem ? t(reasonProblem) : undefined}>
        <Textarea id="loy-extend-reason" rows={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
