import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useParams,
} from "react-router-dom";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  RatingStars,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePosErrorToast,
} from "../pos/pos-errors";

import {
  Fact,
} from "../pos/pos-ui";

import {
  RTG,
  average,
  canReply,
  moderateActions,
  needsReason,
  useModerate,
  useRating,
  useReply,
  type ModerateAction,
  type RatingDetail,
} from "./ratings-common";

const STATUS_TONE = {
  published: "success",
  flagged: "warning",
  hidden: "neutral",
  removed_soft: "danger",
} as const;

/*
 * ==========================================
 * ONE RATING — /ratings/:id (N4 RTG §2.3)
 * ==========================================
 *
 * The stars, comment and dishes; a reply to
 * the guest (one active reply); and for
 * moderators the review signals and publish /
 * hide / flag / remove (hide and remove need a
 * reason).
 */
export function RatingDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const query = useRating(id);
  const rating = query.data;

  return (
    <DetailPageTemplate
      status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      back={{ to: "/ratings", label: t("ratings.back") }}
      tabsLabel={t("ratings.tabs")}
      header={{
        title: rating ? (rating.orderNo ? t("ratings.order", { no: rating.orderNo }) : t("ratings.one")) : "",
        subtitle: rating?.ratedAt ? formatDateTime(rating.ratedAt, language) : undefined,
        status: rating ? <Badge variant={STATUS_TONE[rating.status]}>{t(`ratings.statuses.${rating.status}`)}</Badge> : undefined,
      }}
      tabs={[{ value: "summary", label: t("ratings.summary"), content: rating && <RatingBody rating={rating} /> }]}
    />
  );
}

function RatingBody({ rating }: { rating: RatingDetail }) {
  const { t } = useTranslation("restaurant/pos");
  const canRespond = useCan(RTG.respond);
  const canModerate = useCan(RTG.moderate);
  const axes = [
    ["food", rating.food],
    ["service", rating.service],
    ["ambiance", rating.ambiance],
    ["waiter", rating.waiter],
  ] as const;

  return (
    <div className="space-y-4">
      <Card title={t("ratings.summary")}>
        <div className="flex items-center gap-3">
          <RatingStars value={rating.overall} size="lg" label={t("ratings.overallOf", { count: rating.overall })} />
          <span className="type-page-title text-fg">{average(rating.overall)}</span>
        </div>
        <dl className="grid gap-4 sm:grid-cols-4">
          {axes.map(([axis, value]) =>
            value === null ? null : <Fact key={axis} label={t(`ratings.axes.${axis}`)} value={<RatingStars value={value} label={t("ratings.overallOf", { count: value })} />} />,
          )}
        </dl>
        {rating.comment && (
          <blockquote className="rounded-card bg-surface-muted p-3 type-body text-fg">
            <bdi>{rating.comment}</bdi>
          </blockquote>
        )}
        <dl className="grid gap-4 sm:grid-cols-3">
          <Fact label={t("ratings.branch")} value={<bdi>{rating.branchName ?? "—"}</bdi>} />
          <Fact label={t("ratings.channel")} value={t(`ratings.channels.${rating.channel}`, { defaultValue: t("ratings.channels.platform") })} />
          <Fact label={t("ratings.verifiedLabel")} value={rating.verified ? t("ratings.yes") : t("ratings.no")} />
          <Fact label={t("ratings.waiter")} value={rating.waiterHidden || !rating.waiterName ? "—" : <bdi>{rating.waiterName}</bdi>} />
          <Fact label={t("ratings.customer")} value={<bdi>{rating.customerName ?? "—"}</bdi>} />
          {rating.customerPhone && <Fact label={t("ratings.phone")} value={<bdi dir="ltr">{rating.customerPhone}</bdi>} />}
          {rating.customerEmail && <Fact label={t("ratings.email")} value={<bdi dir="ltr">{rating.customerEmail}</bdi>} />}
        </dl>
      </Card>

      {rating.items.length > 0 && (
        <Card title={t("ratings.dishes")}>
          <ul className="space-y-2">
            {rating.items.map((item, index) => (
              <li key={`${item.name}-${index}`} className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border p-3">
                <span className="min-w-0">
                  <bdi className="type-body-sm font-semibold text-fg">{item.name}</bdi>
                  {item.comment && <span className="block type-caption text-fg-secondary"><bdi>{item.comment}</bdi></span>}
                </span>
                <RatingStars value={item.rating} label={t("ratings.overallOf", { count: item.rating })} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      {canModerate && (rating.flags.length > 0 || rating.fraudScore !== null) && (
        <Card title={t("ratings.signals")}>
          {rating.fraudScore !== null && <p className="type-body-sm text-fg">{t("ratings.fraudScore", { score: rating.fraudScore })}</p>}
          <div className="flex flex-wrap gap-2">
            {rating.flags.map((flag) => (
              <Badge key={flag} variant="warning">{t(`ratings.flags.${flag}`, { defaultValue: t("ratings.flags.other") })}</Badge>
            ))}
          </div>
        </Card>
      )}

      <ReplyCard rating={rating} canRespond={canRespond} />
      {canModerate && moderateActions(rating.status).length > 0 && <ModerateCard rating={rating} />}
    </div>
  );
}

function ReplyCard({ rating, canRespond }: { rating: RatingDetail; canRespond: boolean }) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = usePosErrorToast();
  const reply = useReply();
  const [text, setText] = useState("");
  const open = canReply(rating.status);

  if (!rating.response && (!canRespond || !open)) return null;

  return (
    <Card title={t("ratings.reply")}>
      {rating.response && (
        <div className="rounded-card bg-surface-muted p-3">
          <p className="type-body-sm text-fg"><bdi>{rating.response}</bdi></p>
          {rating.respondedAt && <p className="type-caption text-fg-secondary">{formatDateTime(rating.respondedAt, language)}</p>}
        </div>
      )}
      {canRespond && open && (
        <>
          <FormField id="rtg-reply" label={rating.response ? t("ratings.replyReplace") : t("ratings.replyNew")}>
            <Textarea rows={3} maxLength={1000} value={text} onChange={(event) => setText(event.target.value)} />
          </FormField>
          <div className="flex justify-end">
            <Button
              disabled={text.trim().length < 2 || reply.isPending}
              onClick={() =>
                void reply
                  .mutateAsync({ id: rating.id, text: text.trim() })
                  .then(() => {
                    setText("");
                    toast.success(t("ratings.replySaved"));
                  })
                  .catch(showError)
              }
            >
              {reply.isPending ? t("common.saving") : t("ratings.sendReply")}
            </Button>
          </div>
        </>
      )}
      {!open && <InfoBanner tone="info" title={t("ratings.replyClosed")} />}
    </Card>
  );
}

function ModerateCard({ rating }: { rating: RatingDetail }) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const moderate = useModerate();
  const actions = moderateActions(rating.status);
  const [action, setAction] = useState<ModerateAction | null>(null);
  const [reason, setReason] = useState("");
  const reasonMissing = action !== null && needsReason(action) && reason.trim().length < 3;

  return (
    <Card title={t("ratings.moderate")} description={t("ratings.moderateHint")}>
      <div className="flex flex-wrap gap-2">
        {actions.map((value) => (
          <Button key={value} size="sm" variant={action === value ? (value === "remove" ? "destructive" : "primary") : "outline"} onClick={() => setAction(value)}>
            {t(`ratings.actions.${value}`)}
          </Button>
        ))}
      </div>
      {action && (
        <>
          <FormField id="rtg-moderate-reason" label={t("ratings.reason")} required={needsReason(action)} error={reasonMissing && reason ? t("ratings.reasonShort") : undefined}>
            <Textarea rows={2} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </FormField>
          <div className="flex justify-end">
            <Button
              variant={action === "remove" ? "destructive" : "primary"}
              disabled={reasonMissing || moderate.isPending}
              onClick={() =>
                void moderate
                  .mutateAsync({ id: rating.id, action, reason: reason.trim() || undefined })
                  .then(() => {
                    setAction(null);
                    setReason("");
                    toast.success(t("ratings.moderated"));
                  })
                  .catch(showError)
              }
            >
              {moderate.isPending ? t("common.saving") : t(`ratings.actions.${action}`)}
            </Button>
          </div>
        </>
      )}
    </Card>
  );
}
