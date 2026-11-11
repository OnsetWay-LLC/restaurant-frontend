import {
  useCallback,
  useSyncExternalStore,
} from "react";

import {
  loadPrinterSettings,
  savePrinterSettings,
  type DevicePrinterSettings,
} from "./device-printer";

/*
 * ==========================================
 * DEVICE PRINTER — STORE
 * ==========================================
 *
 * One value per storage key, shared by every
 * component of the app (the card, the print
 * helpers, auto-print after payment).
 */
const cache = new Map<string, DevicePrinterSettings>();
const listeners = new Map<string, Set<() => void>>();

export function getDevicePrinter(key: string): DevicePrinterSettings {
  let value = cache.get(key);

  if (!value) {
    value = loadPrinterSettings(key);
    cache.set(key, value);
  }

  return value;
}

export function setDevicePrinter(key: string, patch: Partial<DevicePrinterSettings>): DevicePrinterSettings {
  const next = { ...getDevicePrinter(key), ...patch };

  cache.set(key, next);
  savePrinterSettings(key, next);
  listeners.get(key)?.forEach((listener) => listener());

  return next;
}

export function useDevicePrinter(key: string): [DevicePrinterSettings, (patch: Partial<DevicePrinterSettings>) => void] {
  const subscribe = useCallback(
    (listener: () => void) => {
      const set = listeners.get(key) ?? new Set();

      set.add(listener);
      listeners.set(key, set);

      return () => set.delete(listener);
    },
    [key],
  );
  const value = useSyncExternalStore(subscribe, () => getDevicePrinter(key), () => getDevicePrinter(key));
  const update = useCallback((patch: Partial<DevicePrinterSettings>) => void setDevicePrinter(key, patch), [key]);

  return [value, update];
}
