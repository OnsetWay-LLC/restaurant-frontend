import {
  useState,
} from "react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  CheckCircle2,
  Copy,
  RefreshCw,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  QrCode,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  FormField,
  InfoBanner,
  RatingInput,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
  createRatingLink,
  getRatingLink,
  recordRating,
} from "./pos-api";

import {
  errorCode,
  showError,
} from "./pos-errors";

import type {
  OrderDetail,
} from "./pos-types";

import {
  SheetFrame,
} from "./SheetFrame";

const AXES = ["food", "service", "ambiance"] as const;

/*
 * ==========================================
 * RATE THIS VISIT (N4 RTG §2.2, §2.3)
 * ==========================================
 *
 * The order's rating link as a QR the guest
 * scans (a new one when it ran out), or the
 * cashier types in what the guest said
 * (channel "staff").
 */
export function RatingSheet({ order, onClose }: { order: OrderDetail; onClose: () => void }) {
  const { t } = useTranslation("pos/pos");
  const queryClient = useQueryClient();
  const linkKey = ["pos", "rating-link", order.id];
  const link = useQuery({
    queryKey: linkKey,
    queryFn: async () => {
      try {
        return await getRatingLink(order.id);
      } catch (error) {
        // not made yet (the server makes it within a minute of payment)
        if (errorCode(error) === "RATING_LINK_NOT_FOUND" || (error as { response?: { status?: number } })?.response?.status === 404) return createRatingLink(order.id);

        throw error;
      }
    },
    retry: false,
  });
  const [renewing, setRenewing] = useState(false);
  const [mode, setMode] = useState<"qr" | "staff">("qr");

  const renew = async () => {
    setRenewing(true);

    try {
      queryClient.setQueryData(linkKey, await createRatingLink(order.id, true));
    } catch (error) {
      showError(error);
    } finally {
      setRenewing(false);
    }
  };

  const data = link.data;
  const url = data ? data.qr_payload_url || data.url : "";
  const stale = Boolean(data && (data.expired || data.used));

  return (
    <SheetFrame title={t("rating.title")} description={t("rating.hint")} onClose={onClose}>
      <div className="flex gap-2">
        <Button variant={mode === "qr" ? "primary" : "outline"} onClick={() => setMode("qr")}>
          {t("rating.showQr")}
        </Button>
        <Button variant={mode === "staff" ? "primary" : "outline"} onClick={() => setMode("staff")}>
          {t("rating.record")}
        </Button>
      </div>

      {mode === "staff" ? (
        <StaffRatingForm order={order} onDone={onClose} />
      ) : link.isLoading ? (
        <Skeleton className="mx-auto size-56" />
      ) : link.isError ? (
        <InfoBanner tone="warning" title={errorCode(link.error) === "ORDER_NOT_CLOSED" ? t("rating.notPaid") : t("rating.cantLoad")} />
      ) : data ? (
        <div className="flex flex-col items-center gap-3">
          {stale ? (
            <InfoBanner tone="info" title={data.used ? t("rating.used") : t("rating.expired")} />
          ) : (
            <>
              <QrCode value={url} label={t("rating.qrLabel")} className="size-56 rounded-xl bg-white p-2" />
              <p className="max-w-full break-all text-center type-caption text-fg-secondary" dir="ltr">
                {url}
              </p>
              {data.expires_at && <Badge variant="neutral">{t("rating.expires", { date: formatDateTime(data.expires_at, i18n.language) })}</Badge>}
            </>
          )}
          <div className="flex flex-wrap justify-center gap-2">
            {!stale && (
              <Button
                variant="outline"
                onClick={() =>
                  void navigator.clipboard
                    ?.writeText(url)
                    .then(() => toast.success(t("rating.copied")))
                    .catch(() => undefined)
                }
              >
                <Copy aria-hidden="true" className="size-4" />
                {t("rating.copy")}
              </Button>
            )}
            {!data.used && (
              <Button variant="ghost" isLoading={renewing} onClick={() => void renew()}>
                <RefreshCw aria-hidden="true" className="size-4" />
                {t("rating.renew")}
              </Button>
            )}
          </div>
        </div>
      ) : null}
    </SheetFrame>
  );
}

function StaffRatingForm({ order, onDone }: { order: OrderDetail; onDone: () => void }) {
  const { t } = useTranslation("pos/pos");
  const dir = i18n.dir() === "rtl" ? "rtl" : "ltr";
  const labels = [1, 2, 3, 4, 5].map((value) => t(`rating.stars.${value}`));
  const [overall, setOverall] = useState(0);
  const [axes, setAxes] = useState<Record<(typeof AXES)[number], number>>({ food: 0, service: 0, ambiance: 0 });
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [key] = useState(createIdempotencyKey);

  const save = async () => {
    setBusy(true);

    try {
      await recordRating(
        {
          order_id: order.id,
          overall,
          ...Object.fromEntries(AXES.filter((axis) => axes[axis] > 0).map((axis) => [axis, axes[axis]])),
          comment: comment.trim() || undefined,
          customer_id: order.customer_id ?? undefined,
        },
        key,
      );
      setSaved(true);
      toast.success(t("rating.saved"));
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  if (saved) {
    return (
      <div className="flex flex-col items-center gap-3 py-6 text-center">
        <CheckCircle2 aria-hidden="true" className="size-10 text-success" />
        <p className="type-body text-fg">{t("rating.saved")}</p>
        <Button onClick={onDone}>{t("common.close")}</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <p className="type-label text-fg">{t("rating.overall")}</p>
        <RatingInput aria-label={t("rating.overall")} value={overall} onChange={setOverall} labels={labels} dir={dir} size="lg" />
      </div>
      {AXES.map((axis) => (
        <div key={axis} className="space-y-1">
          <p className="type-label text-fg">{t(`rating.axes.${axis}`)}</p>
          <RatingInput aria-label={t(`rating.axes.${axis}`)} value={axes[axis]} onChange={(value) => setAxes((current) => ({ ...current, [axis]: value }))} labels={labels} dir={dir} />
        </div>
      ))}
      <FormField id="rating-comment" label={t("rating.comment")}>
        <Textarea rows={3} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} />
      </FormField>
      <Button className="w-full" size="lg" disabled={overall < 1} isLoading={busy} onClick={() => void save()}>
        {t("rating.save")}
      </Button>
    </div>
  );
}
