import {
  useEffect,
  useState,
} from "react";

import {
  guestError,
  trackOrder,
  type Tracker,
} from "./guest-api";

import {
  useGuestText,
} from "./guest-text";

import {
  nextPollMs,
} from "./order-progress-logic";

/*
 * ==========================================
 * THE TRACKER, ASKED AGAIN AS THE SERVER SAYS
 * ==========================================
 *
 * GET /public/qr/o/:token (QR §1.4), again
 * after `poll_after_seconds` (3 s at least)
 * until the order is completed or cancelled; a
 * failed call tries again in 15 s. No token =
 * nothing to ask (the table's order before the
 * server sends one).
 */
export function useTracker(token: string): { data: Tracker | null; failure: string | null } {
  const { t } = useGuestText();
  const [data, setData] = useState<Tracker | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;

    let stop = false;
    let timer = 0;

    const load = () => {
      trackOrder(token)
        .then((next) => {
          if (stop) return;

          setData(next);
          setFailure(null);

          const wait = nextPollMs(next);

          if (wait !== null) timer = window.setTimeout(load, wait);
        })
        .catch((error) => {
          if (stop) return;

          setFailure(guestError(t, error));
          timer = window.setTimeout(load, 15_000);
        });
    };

    load();

    return () => {
      stop = true;
      window.clearTimeout(timer);
    };
  }, [token, t]);

  return { data, failure };
}
