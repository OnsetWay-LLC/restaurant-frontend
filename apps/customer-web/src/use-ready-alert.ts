import {
  useEffect,
  useRef,
} from "react";

import {
  startReadyAlert,
  stopReadyAlert,
} from "./guest-alert";

import {
  useGuestText,
} from "./guest-text";

import {
  shouldAlert,
  type ProgressStatus,
} from "./order-progress-logic";

/*
 * ==========================================
 * THE PAGER — RING WHEN IT'S READY
 * ==========================================
 *
 * When the order turns ready: the phone rings
 * and buzzes every few seconds until the guest
 * touches the screen (guest-alert), once — later
 * polls stay quiet — and the tab's title says
 * it while it's ready. Used by the order page
 * (/o/:token); the table page rings per batch.
 */
export function useReadyAlert(status: ProgressStatus | null, orderNo: string | null, vibrate = false): void {
  const { t } = useGuestText();
  const alerted = useRef(false);
  const ready = status === "ready";

  useEffect(() => {
    if (!status || !shouldAlert(alerted.current, { status, vibrate })) return;

    alerted.current = true;
    startReadyAlert();
  }, [status, vibrate]);

  // Leaving the page stops the ring.
  useEffect(() => () => stopReadyAlert(), []);

  useEffect(() => {
    if (!ready) return;

    const before = document.title;

    document.title = orderNo ? t("tracker.readyTab", { number: orderNo }) : t("tracker.readyTabNoNumber");

    return () => {
      document.title = before;
    };
  }, [ready, orderNo, t]);
}
