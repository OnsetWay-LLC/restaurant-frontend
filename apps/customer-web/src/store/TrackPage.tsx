import {
  useEffect,
  useState,
} from "react";

import {
  useParams,
} from "react-router-dom";

import {
  Message,
} from "../guest-ui";

import {
  OrderSteps,
} from "./OrderPage";

import {
  trackPublic,
} from "./store-api";

import {
  isFinished,
  type TrackInfo,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  rememberedBranch,
  useStoreMenu,
} from "./store-hooks";

import {
  PageSkeleton,
  Section,
  StoreShell,
} from "./store-ui";

/*
 * ==========================================
 * FOLLOW AN ORDER — /order/track/:token
 * ==========================================
 *
 * C1 §5 #20: open to anyone with the link; no
 * personal or payment details. Asked again at
 * the server's pace (poll_after_seconds) until
 * the order is done.
 */
export function TrackPage() {
  const { token = "" } = useParams();
  const { t, language, problem } = useStoreText();
  const [info, setInfo] = useState<TrackInfo | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const { menu, branding } = useStoreMenu(rememberedBranch());

  useEffect(() => {
    let stop = false;
    let timer = 0;

    const load = () =>
      trackPublic(token)
        .then((next) => {
          if (stop) return;

          setInfo(next);
          setFailure(null);
          if (!isFinished(next.status)) timer = window.setTimeout(() => void load(), next.pollAfterSeconds * 1000);
        })
        .catch((error) => {
          if (stop) return;

          setFailure(error);
          // A passing network hiccup: try again a bit later.
          timer = window.setTimeout(() => void load(), 30_000);
        });

    void load();

    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [token]);

  if (!info) return failure ? <Message title={t("track.cantFind")} body={problem(failure)} /> : <PageSkeleton />;

  return (
    <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={menu?.restaurant_name ?? ""} title={t("order.number", { number: info.orderNo })}>
      <h1 className="text-center text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("order.number", { number: info.orderNo })}</h1>
      <Section title={t("order.status")}>
        <p className="text-sm text-(--mr-muted)">
          {[
            info.branchName,
            info.orderType ? t(`type.${info.orderType}`) : null,
            info.scheduledFor ? t("when.at", { time: new Date(info.scheduledFor).toLocaleString(language, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) }) : info.etaMinutes && !isFinished(info.status) ? t("address.eta", { count: info.etaMinutes }) : null,
          ].filter(Boolean).join(" · ")}
        </p>
        <OrderSteps status={info.status} />
        {!isFinished(info.status) && <p className="text-center text-xs text-(--mr-muted)">{t("track.live")}</p>}
      </Section>
    </StoreShell>
  );
}
