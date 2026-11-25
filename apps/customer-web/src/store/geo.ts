import {
  browserStore,
} from "../direct-session";

import {
  PLACE_KEY,
  readPlace,
} from "./store-logic";

/*
 * ==========================================
 * THE DEVICE'S LOCATION
 * ==========================================
 *
 * Asked only when the guest taps "use my
 * location"; a refusal is fine (they pick a
 * branch or place the pin by hand).
 */
export type Place = { latitude: number; longitude: number };

export type LocateFailure = "denied" | "unavailable" | "unsupported" | "insecure";

/*
 * The device's location, once. The last one is
 * kept to start the next pin there.
 */
export function locate(): Promise<Place> {
  return new Promise((resolve, reject) => {
    // browsers give the location to https (or localhost) pages only; http says "denied" at once
    if (typeof window !== "undefined" && window.isSecureContext === false) {
      reject("insecure" satisfies LocateFailure);

      return;
    }

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      reject("unsupported" satisfies LocateFailure);

      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const place = { latitude: Number(position.coords.latitude.toFixed(6)), longitude: Number(position.coords.longitude.toFixed(6)) };

        browserStore.set(PLACE_KEY, JSON.stringify(place));
        resolve(place);
      },
      (error) => reject((error.code === error.PERMISSION_DENIED ? "denied" : "unavailable") satisfies LocateFailure),
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 60_000 },
    );
  });
}

export const lastPlace = () => readPlace(browserStore.get(PLACE_KEY));

