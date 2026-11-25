import {
  useEffect,
  useState,
} from "react";

import {
  secondsLeft,
} from "./kiosk-logic";

/*
 * Counts down to the start screen; `key` the
 * caller's element by screen so it starts over
 * on a new screen.
 */
export function useReturnCountdown(active: boolean, seconds: number, onEnd: () => void): number {
  const [began] = useState(() => Date.now());
  const [left, setLeft] = useState(seconds);

  useEffect(() => {
    if (!active) return;

    const timer = window.setInterval(() => {
      const next = secondsLeft(began, Date.now(), seconds);

      setLeft(next);
      if (next === 0) {
        window.clearInterval(timer);
        onEnd();
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [active, began, seconds, onEnd]);

  return left;
}
