import {
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  toApiError,
} from "@onsetway/api-client";

import type {
  TFunction,
} from "i18next";

import {
  formatMoney,
} from "../guest-logic";

import {
  useGuestText,
} from "../guest-text";

/*
 * ==========================================
 * STORE TEXTS — customer/store
 * ==========================================
 *
 * The store speaks the guest's language (like
 * the menu). Server codes become words from
 * `problem.*` here, else the shared errors
 * (`errors:server.*`), else a general line — a
 * raw code is never shown.
 */
export const STORE_NAMESPACE = "customer/store";

export type StoreT = TFunction<"customer/store">;

const NAMESPACES = [STORE_NAMESPACE, "errors"];

const loaded = (language: string) => i18n.isInitialized && NAMESPACES.every((namespace) => i18n.hasResourceBundle(language, namespace));

export function useStoreText() {
  const guest = useGuestText();
  const { language } = guest;
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (loaded(language)) return;

    let stop = false;

    void i18n
      .loadNamespaces(NAMESPACES)
      .then(() => i18n.loadLanguages(language))
      .catch(() => undefined)
      .finally(() => {
        if (!stop) setDone(language);
      });

    return () => {
      stop = true;
    };
  }, [language]);

  const t = useMemo(() => i18n.getFixedT(language, STORE_NAMESPACE) as StoreT, [language]);
  const errors = useMemo(() => i18n.getFixedT(language, "errors"), [language]);

  /*
   * A failed call, in words for the guest.
   */
  const problem = useCallback(
    (error: unknown): string => {
      const failure = toApiError(error);
      const code = failure.code;

      if (failure.kind === "network") return t("problem.offline");
      if (code && i18n.exists(`problem.${code}`, { lng: language, ns: STORE_NAMESPACE })) return t(`problem.${code}`);
      if (code && i18n.exists(`server.${code}`, { lng: language, ns: "errors" })) return errors(`server.${code}`);

      return t("problem.general");
    },
    [t, errors, language],
  );

  const money = useMemo(() => (value: string | number | null | undefined, currency: string) => (value === null || value === undefined ? "" : formatMoney(value, currency, language)), [language]);

  return { ...guest, t, menuT: guest.t, problem, money, ready: guest.ready && (done === language || loaded(language)) };
}
