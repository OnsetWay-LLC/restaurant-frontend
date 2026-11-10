import type {
  ReactNode,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Select,
} from "@onsetway/ui";

import {
  useCan,
} from "@onsetway/access-control";

import {
  CRM,
  useSegments,
} from "../crm/crm-common";

import {
  MKT,
  useTemplates,
} from "./marketing-common";

import {
  CAMPAIGN_TONE,
  MESSAGE_TONE,
  oneOf,
  MESSAGE_STATUSES,
  smsSegments,
  type CampaignStatus,
  type Channel,
} from "./marketing-logic";

/*
 * ==========================================
 * MARKETING — SHARED PIECES
 * ==========================================
 */
export {
  CustomerPicker,
  EmptyLine,
  TablePager,
  TableScroll,
} from "../crm/crm-ui";

export type {
  PickedCustomer,
} from "../crm/crm-ui";

export function ChannelBadge({
  channel,
}: {
  channel: Channel | "all" | null | undefined;
}) {
  const { t } = useTranslation("restaurant/marketing");

  if (!channel) return <span className="text-fg-secondary">—</span>;

  return <Badge variant="neutral">{t(`channels.${channel}`)}</Badge>;
}

export function CampaignStatusBadge({
  status,
}: {
  status: CampaignStatus;
}) {
  const { t } = useTranslation("restaurant/marketing");

  return <Badge variant={CAMPAIGN_TONE[status] ?? "neutral"}>{t(`campaignStatus.${status}`)}</Badge>;
}

export function MessageStatusBadge({
  status,
}: {
  status: string;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const known = oneOf(MESSAGE_STATUSES, status);

  return <Badge variant={known ? MESSAGE_TONE[known] : "neutral"}>{known ? t(`messageStatus.${known}`) : t("common.unknown")}</Badge>;
}

/*
 * How the message reads on a phone. Always
 * plain text: React escapes it, so a template
 * with "<b>" shows "<b>" and never runs HTML.
 */
export function MessagePreview({
  channel,
  subject,
  body,
  dir,
}: {
  channel: Channel;
  subject?: string | null;
  body: string;
  dir?: "rtl" | "ltr";
}) {
  const { t } = useTranslation("restaurant/marketing");

  return (
    <div className="rounded-card border border-border bg-surface-muted p-3">
      <div className="mx-auto max-w-sm space-y-2 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-border" dir={dir}>
        {channel === "email" && subject ? <p className="border-b border-border pb-2 type-label text-fg">{subject}</p> : null}
        {body ? (
          <p className="whitespace-pre-wrap break-words type-body-sm text-fg">{body}</p>
        ) : (
          <p className="type-caption text-fg-secondary">{t("templates.emptyBody")}</p>
        )}
      </div>
      {channel === "sms" && body ? <SmsMeter text={body} /> : null}
    </div>
  );
}

export function SmsMeter({
  text,
}: {
  text: string;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const count = smsSegments(text);

  return (
    <p className="mt-2 text-center type-caption text-fg-secondary">
      {t(count.encoding === "gsm7" ? "templates.gsm7" : "templates.ucs2")} · {t("templates.chars", { count: count.units })} · {t("templates.segments", { count: count.segments })}
    </p>
  );
}

/*
 * A filter select with an "all" choice.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  allLabel: string;
}) {
  return (
    <div className="w-full sm:w-48">
      <Select
        aria-label={label}
        dir={i18n.dir()}
        value={value || "all"}
        onValueChange={(next) => onChange(next === "all" ? "" : next)}
        options={[{ value: "all", label: allLabel }, ...options]}
      />
    </div>
  );
}

/*
 * Active templates of one channel (template.view).
 */
export function TemplateSelect({
  channel,
  value,
  onChange,
  invalid,
  fallbackLabel,
}: {
  channel: Channel;
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  fallbackLabel?: string | null;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const canView = useCan(MKT.templateView);
  const query = useTemplates({ channel, is_active: true, limit: 200 }, canView);
  const rows = query.data?.items ?? [];
  const options = rows.map((row) => ({ value: row.id, label: row.name }));

  if (value && !options.some((option) => option.value === value)) options.unshift({ value, label: fallbackLabel ?? t("templates.current") });

  return (
    <Select
      aria-label={t("campaigns.template")}
      dir={i18n.dir()}
      value={value || undefined}
      isInvalid={invalid}
      placeholder={query.isPending && canView ? t("common.loading") : rows.length ? t("campaigns.pickTemplate") : t("campaigns.noTemplates")}
      onValueChange={onChange}
      options={options}
    />
  );
}

/*
 * The CRM's saved segments (crm.segment.view).
 */
export function SegmentSelect({
  value,
  onChange,
  invalid,
  fallbackLabel,
}: {
  value: string;
  onChange: (id: string) => void;
  invalid?: boolean;
  fallbackLabel?: string | null;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const canView = useCan(CRM.segmentView);
  const query = useSegments();
  const rows = canView ? (query.data ?? []).filter((row) => row.is_active || row.id === value) : [];
  const options = rows.map((row) => ({ value: row.id, label: row.name }));

  if (value && !options.some((option) => option.value === value)) options.unshift({ value, label: fallbackLabel ?? t("campaigns.currentSegment") });

  return (
    <Select
      aria-label={t("audience.segment")}
      dir={i18n.dir()}
      value={value || undefined}
      isInvalid={invalid}
      placeholder={!canView ? t("campaigns.noSegmentAccess") : rows.length ? t("campaigns.pickSegment") : t("campaigns.noSegments")}
      disabled={!canView}
      onValueChange={onChange}
      options={options}
    />
  );
}

/*
 * A label / value pair in a summary grid.
 */
export function Fact({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="min-w-0 space-y-0.5">
      <dt className="type-caption text-fg-secondary">{label}</dt>
      <dd className="break-words type-body-sm text-fg">{children}</dd>
    </div>
  );
}
