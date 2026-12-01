import {
  useCallback,
  useEffect,
  useState,
} from "react";

import {
  startRushSiren,
  stopRushSiren,
} from "./chime";

import {
  getOverview,
  type StationLoad,
} from "./kds-tickets";

import {
  forgetEndedRushes,
  keepAcknowledged,
  ringing,
  rushedFromHere,
  rushedHere,
} from "./rush-alarm";

const POLL_MS = 5_000;

// fired after a rush is turned on/off here, so screens check at once
export const RUSH_CHANGED = "kds:rush-changed";

/*
 * ==========================================
 * THE RUSH ALARM (every kitchen screen)
 * ==========================================
 *
 * Every few seconds: is the station this screen
 * shows rushed (any station, on "all")? Then the
 * screen shakes, its edge flashes red and the
 * siren wails until someone presses "on it".
 */
export function useRushAlarm(branchId: string, activeStation: string, sound: boolean) {
  const [state, setState] = useState<{ branchId: string; stations: StationLoad[] } | null>(null);
  const [acknowledged, setAcknowledged] = useState<ReadonlySet<string>>(() => new Set());

  const load = useCallback(() => {
    if (!branchId) return;

    getOverview(branchId)
      .then((next) => {
        forgetEndedRushes(next.stations);
        setState({ branchId, stations: next.stations });
        // a station whose rush ended is forgotten, so its next rush rings again
        setAcknowledged((current) => {
          const kept = keepAcknowledged(current, next.stations.filter((row) => row.rush_mode));

          return kept.size === current.size ? current : kept;
        });
      })
      // no access or offline: no alarm (the board still works)
      .catch(() => undefined);
  }, [branchId]);

  useEffect(() => {
    load();

    const timer = window.setInterval(load, POLL_MS);

    window.addEventListener(RUSH_CHANGED, load);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(RUSH_CHANGED, load);
    };
  }, [load]);

  const stations = state?.branchId === branchId ? state.stations : [];
  const fromHere = rushedFromHere();
  const alarm = ringing(rushedHere(stations, activeStation), acknowledged).filter((row) => !fromHere.has(row.station_id));
  const on = alarm.length > 0;

  useEffect(() => {
    if (on && sound) startRushSiren();
    else stopRushSiren();
  }, [on, sound]);

  useEffect(() => stopRushSiren, []);

  const acknowledge = () => setAcknowledged((current) => new Set([...current, ...alarm.map((row) => row.station_id)]));

  return { alarm, acknowledge };
}
