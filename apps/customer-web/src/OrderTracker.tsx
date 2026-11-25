import {
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  useGuestText,
} from "./guest-text";

import {
  GuestFrame,
  Loading,
  Message,
} from "./guest-ui";

import {
  isFinal,
  stageIndex,
  trackerLineKey,
  trackerPickup,
  trackerStageLabelKey,
  trackerTone,
} from "./order-progress-logic";

import {
  AlertMe,
} from "./OrderProgress";

import {
  useReadyAlert,
} from "./use-ready-alert";

import {
  OrderCard,
} from "./OrderCard";

import {
  batchItems,
} from "./table-pager-logic";

import {
  useTracker,
} from "./use-tracker";

import {
  useTrackerLook,
} from "./use-tracker-look";

/*
 * ==========================================
 * ORDER STATUS — /o/:token (QR v1.0 §1.4)
 * ==========================================
 *
 * The QR on a kiosk or takeaway receipt: the
 * same order card as the table's pager (number,
 * time, four steps, where it is, the dishes
 * with a chip each when the server sends them),
 * refreshed as the server asks. «Alert me»
 * unlocks the sound; when it's ready the phone
 * rings and buzzes until touched, the green
 * panel says where to collect it and the tab's
 * title shows it. It wears the restaurant's
 * menu look (logo, colours, fonts) like the
 * table's pager (use-tracker-look.ts).
 */
export function OrderTracker() {
  const { token = "" } = useParams();
  const { t } = useGuestText();
  const [search] = useSearchParams();
  const { data, failure } = useTracker(token);
  const look = useTrackerLook(data, search.get("b"));

  useReadyAlert(data?.status ?? null, data?.order_no ?? null, data?.vibrate === true);

  if (!data && failure) return <Message title={t("guest.cantOpen")} body={failure} />;

  if (!data || !look.ready) return <Loading />;

  const pickup = trackerPickup(data);
  const status = data.status;
  const ready = status === "ready";

  return (
    <GuestFrame branding={look.branding} name={look.restaurantName} reach>
      <section className="flex w-full flex-col items-center gap-4" aria-label={t("tracker.yourOrder")}>
        {!isFinal(status) && !ready && <AlertMe />}

        <OrderCard
          title={data.order_no ? t("tracker.batchTitle", { number: data.order_no }) : t("tracker.yourOrder")}
          at={data.created_at}
          current={stageIndex(status)}
          stopped={status === "cancelled"}
          labelOf={(stage) => t(trackerStageLabelKey(stage, pickup))}
          ready={ready}
          readyLine={t(trackerLineKey("ready", pickup))}
          line={t(trackerLineKey(status, pickup))}
          tone={trackerTone(status)}
          items={batchItems(data)}
        />

        {failure && <p className="text-sm text-(--mr-muted)">{failure}</p>}
      </section>
    </GuestFrame>
  );
}
