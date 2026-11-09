/*
 * The last shift this device closed, so the
 * Z report stays one tap away (per device).
 */
const LAST_SHIFT_KEY = "onsetway:pos:last-closed-shift";

export function rememberClosedShift(shiftId: string) {
  try {
    window.localStorage.setItem(LAST_SHIFT_KEY, shiftId);
  } catch {
    // per-device convenience only
  }
}

export function lastClosedShift(): string | null {
  try {
    return window.localStorage.getItem(LAST_SHIFT_KEY);
  } catch {
    return null;
  }
}
