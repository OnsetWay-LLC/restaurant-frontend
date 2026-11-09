import {
  useEffect,
  useState,
} from "react";

/*
 * The current time, ticking every `ms` while
 * `active` (countdowns on held lines).
 */
export function useNow(active: boolean, ms = 1000): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;

    const timer = window.setInterval(() => setNow(Date.now()), ms);

    return () => window.clearInterval(timer);
  }, [active, ms]);

  return now;
}
