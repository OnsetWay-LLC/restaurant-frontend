import {
  useState,
} from "react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useDebouncedValue,
} from "../../lib/use-debounced-value";

import {
  createIdempotencyKey,
  shouldKeepIdempotencyKey,
} from "../../lib/idempotency";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useCancelCampaign,
  useLaunchCampaign,
  useMktSettings,
  useScheduleCampaign,
  useSchedulePreview,
  type Campaign,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  isoOfLocal,
  localInputOf,
  reasonProblem,
  scheduleProblem,
  SEND_POLICIES,
  textAt,
  type SendPolicy,
} from "./marketing-logic";

/*
 * ==========================================
 * CAMPAIGN — launch, schedule, cancel (MKT §6)
 * ==========================================
 */

/*
 * Launch now. One Idempotency-Key per attempt:
 * kept only when the answer never came (network),
 * so a retry can't send twice.
 */
export function LaunchDialog({
  campaign,
  onClose,
}: {
  campaign: Campaign;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const launch = useLaunchCampaign();
  const [key, setKey] = useState(createIdempotencyKey);

  return (
    <ConfirmDialog
      open
      onOpenChange={() => onClose()}
      title={t("campaigns.launchTitle", { name: campaign.name })}
      description={t("campaigns.launchHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("campaigns.launch")}
      confirmLoadingLabel={t("campaigns.launching")}
      confirmVariant="primary"
      onConfirm={async () => {
        await launch.mutateAsync({ id: campaign.id, key });
        toast.success(t("campaigns.launched"));
      }}
      onConfirmError={(error) => {
        if (!shouldKeepIdempotencyKey(error)) setKey(createIdempotencyKey());
        showError(error);
      }}
    />
  );
}

export function ScheduleSheet({
  campaign,
  onClose,
}: {
  campaign: Campaign;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useMktErrorToast();
  const schedule = useScheduleCampaign();
  const settings = useMktSettings();
  const [local, setLocal] = useState(localInputOf(campaign.scheduled_at));
  const [policy, setPolicy] = useState<SendPolicy>(campaign.send_window_policy ?? "defer");
  const [tried, setTried] = useState(false);
  const problem = scheduleProblem(local, new Date(), settings.data?.blocked_dates ?? []);
  const debounced = useDebouncedValue(local);
  const iso = !scheduleProblem(debounced, new Date()) ? isoOfLocal(debounced) : null;
  const preview = useSchedulePreview(campaign.id, iso);
  const effective = preview.data && !preview.isPlaceholderData ? textAt(preview.data, ["effective_at", "adjusted_at", "send_at", "starts_at", "scheduled_at"]) : null;
  const outside = preview.data && !preview.isPlaceholderData ? preview.data.outside_window === true || preview.data.inside_window === false : false;

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("campaigns.scheduleTitle")}
      description={t("campaigns.scheduleHint")}
      submitLabel={t("campaigns.schedule")}
      isSubmitting={schedule.isPending}
      isDirty={local !== localInputOf(campaign.scheduled_at)}
      onSubmit={async () => {
        setTried(true);

        const at = isoOfLocal(local);

        if (problem || !at) return;

        try {
          await schedule.mutateAsync({ id: campaign.id, scheduledAt: at, policy });
          toast.success(t("campaigns.scheduled"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-schedule-at" label={t("campaigns.scheduleAt")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="mkt-schedule-at" type="datetime-local" dir="ltr" value={local} onChange={(event) => setLocal(event.target.value)} />
      </FormField>
      <FormField id="mkt-schedule-policy" label={t("campaigns.fields.send_window_policy")} description={t(`policies.${policy}Hint`)}>
        <Select
          aria-label={t("campaigns.fields.send_window_policy")}
          dir={i18n.dir()}
          value={policy}
          onValueChange={(value) => setPolicy(value as SendPolicy)}
          options={SEND_POLICIES.map((item) => ({ value: item, label: t(`policies.${item}`) }))}
        />
      </FormField>
      {settings.data && (
        <p className="type-caption text-fg-secondary">
          {t("campaigns.windowLine", { from: settings.data.window_start, to: settings.data.window_end })}
        </p>
      )}
      {effective && <InfoBanner tone={outside ? "warning" : "info"} title={outside ? t("campaigns.outsideWindow") : t("campaigns.willStart")} description={formatDateTime(effective, language)} />}
      {!effective && outside && <InfoBanner tone="warning" title={t("campaigns.outsideWindow")} />}
    </FormSheet>
  );
}

export function CancelSheet({
  campaign,
  onClose,
}: {
  campaign: Campaign;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const cancel = useCancelCampaign();
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const problem = reasonProblem(reason);

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t("campaigns.cancelTitle", { name: campaign.name })}
      description={t("campaigns.cancelHint")}
      submitLabel={t("campaigns.cancelCampaign")}
      submitVariant="destructive"
      isSubmitting={cancel.isPending}
      isDirty={Boolean(reason)}
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await cancel.mutateAsync({ id: campaign.id, reason: reason.trim() });
          toast.success(t("campaigns.cancelled"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="mkt-cancel-reason" label={t("common.reason")} required error={tried && problem ? t(problem) : undefined}>
        <Textarea id="mkt-cancel-reason" rows={3} maxLength={300} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
