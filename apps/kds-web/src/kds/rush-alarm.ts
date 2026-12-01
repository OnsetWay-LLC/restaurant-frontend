import type {
  StationLoad,
} from "./kds-tickets";

/*
 * ==========================================
 * THE RUSH ALARM — which screens ring
 * ==========================================
 *
 * A kitchen has areas, each screen showing one
 * station. Rushing a station rings only the
 * screens on that station (and the screens on
 * "all stations"). The alarm keeps going until
 * someone at the screen presses "on it"; a
 * station rushed again later rings again.
 */
export function rushedHere(stations: readonly StationLoad[], activeStation: string): StationLoad[] {
  return stations.filter((row) => row.rush_mode && (!activeStation || row.station_id === activeStation));
}

/*
 * Pressed "on it" for stations that are no longer
 * rushed are forgotten — so their next rush rings.
 */
export function keepAcknowledged(acknowledged: ReadonlySet<string>, rushed: readonly StationLoad[]): Set<string> {
  const ids = new Set(rushed.map((row) => row.station_id));

  return new Set([...acknowledged].filter((id) => ids.has(id)));
}

export const ringing = (rushed: readonly StationLoad[], acknowledged: ReadonlySet<string>) => rushed.filter((row) => !acknowledged.has(row.station_id));

/*
 * "Rush every station": on for all when any is
 * off, off for all when every one is on.
 */
export function rushAllPlan(stations: readonly StationLoad[]): { active: boolean; ids: string[] } {
  const active = stations.some((row) => !row.rush_mode);

  return { active, ids: stations.filter((row) => row.rush_mode !== active).map((row) => row.station_id) };
}

/*
 * A rush turned on from this very screen (the
 * manager's) doesn't ring back at them.
 */
const fromHere = new Set<string>();

export function markRushedHere(ids: readonly string[], active: boolean): void {
  ids.forEach((id) => (active ? fromHere.add(id) : fromHere.delete(id)));
}

export const rushedFromHere = () => new Set(fromHere);

// a rush that ended (turned off anywhere) is no longer "from here"
export function forgetEndedRushes(stations: readonly StationLoad[]): void {
  const on = new Set(stations.filter((row) => row.rush_mode).map((row) => row.station_id));

  [...fromHere].forEach((id) => !on.has(id) && fromHere.delete(id));
}
