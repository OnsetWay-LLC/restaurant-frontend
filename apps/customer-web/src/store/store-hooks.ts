import {
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  brandingOf,
  directSession,
} from "../guest-api";

import {
  browserStore,
} from "../direct-session";

import type {
  MenuSource,
} from "../guest-logic";

import {
  branches,
  storeMenu,
} from "./store-api";

import {
  BRANCH_KEY,
  jsonLdText,
  seoFor,
  type StoreMenu,
} from "./store-logic";

/*
 * ==========================================
 * ONLINE STORE — SHARED HOOKS
 * ==========================================
 */
export const rememberBranch = (code: string) => browserStore.set(BRANCH_KEY, code);
export const rememberedBranch = () => browserStore.get(BRANCH_KEY);

export function useSession() {
  return useSyncExternalStore(directSession.subscribe, directSession.current);
}

/*
 * The store's menu (and so its look) for a
 * branch; without one, the last branch used,
 * else the first branch that sells online.
 */
export function useStoreMenu(branchCode: string | null, excludeAllergens: readonly string[] = [], src: MenuSource | null = null) {
  const [code, setCode] = useState<string | null>(branchCode ?? rememberedBranch());
  const [loaded, setLoaded] = useState<{ key: string; menu: StoreMenu } | null>(null);
  const [failure, setFailure] = useState<{ key: string; error: unknown } | null>(null);
  const wanted = branchCode ?? code;
  const exclude = excludeAllergens.join(",");
  const key = `${wanted}|${exclude}|${src ?? ""}`;

  useEffect(() => {
    if (wanted) return;

    let stop = false;

    branches()
      .then((rows) => !stop && setCode(rows[0]?.code ?? ""))
      .catch(() => !stop && setCode(""));

    return () => {
      stop = true;
    };
  }, [wanted]);

  useEffect(() => {
    if (!wanted) return;

    let stop = false;

    storeMenu(wanted, { excludeAllergens: exclude ? exclude.split(",") : [], src })
      .then((menu) => !stop && setLoaded({ key, menu }))
      .catch((error) => !stop && setFailure({ key, error }));

    return () => {
      stop = true;
    };
  }, [wanted, exclude, src, key]);

  // While a filtered menu loads, the last one stays on screen.
  const menu = loaded?.menu ?? null;
  const branding = useMemo(() => brandingOf(menu?.branding), [menu?.branding]);

  return {
    menu,
    branding,
    fresh: loaded?.key === key,
    failure: failure?.key === key ? failure.error : null,
    noBranch: code === "" && !branchCode,
  };
}

/*
 * The page title, description and the server's
 * JSON-LD (as text in a script tag; never as
 * HTML).
 */
export function useStoreSeo(menu: StoreMenu | null, language: string) {
  useEffect(() => {
    if (!menu) return;

    const before = document.title;
    const seo = seoFor(menu.seo, menu.branch.id, language);
    const name = menu.restaurant_name || menu.branch.name;

    document.title = seo?.title || [name, menu.branch.name].filter(Boolean).filter((part, index, all) => all.indexOf(part) === index).join(" · ");

    let meta = document.head.querySelector<HTMLMetaElement>('meta[name="description"]');
    const madeMeta = !meta;
    const beforeDescription = meta?.content ?? "";

    if (seo?.description) {
      if (!meta) {
        meta = document.createElement("meta");
        meta.name = "description";
        document.head.appendChild(meta);
      }

      meta.content = seo.description;
    }

    let robots: HTMLMetaElement | null = null;

    if (seo?.noindex) {
      robots = document.createElement("meta");
      robots.name = "robots";
      robots.content = "noindex";
      document.head.appendChild(robots);
    }

    const ld = jsonLdText(menu.jsonLd);
    let script: HTMLScriptElement | null = null;

    if (ld) {
      script = document.createElement("script");
      script.type = "application/ld+json";
      script.textContent = ld;
      document.head.appendChild(script);
    }

    return () => {
      document.title = before;
      script?.remove();
      robots?.remove();
      if (meta && madeMeta) meta.remove();
      else if (meta) meta.content = beforeDescription;
    };
  }, [menu, language]);
}

const LANGUAGE_KEY = "onsetway:store:language";

const savedLanguage = (): string | null => {
  try {
    return sessionStorage.getItem(LANGUAGE_KEY);
  } catch {
    return null;
  }
};

/*
 * The store speaks the menu's own languages
 * (menu branding → menu_languages): the visit
 * opens in the first one (like the table and
 * the kiosk); the guest's switch is kept for
 * the visit (a reload too), as long as it is
 * one of them.
 */
export function useStoreLanguage(languages: readonly string[] | undefined) {
  const list = (languages ?? []).join(",");

  useEffect(() => {
    const codes = list ? list.split(",") : [];

    if (!codes.length) return;

    const saved = savedLanguage();
    const wanted = saved && codes.includes(saved) ? saved : codes[0];

    if ((i18n.resolvedLanguage ?? "") !== wanted) void i18n.changeLanguage(wanted);

    const keep = (code: string) => {
      if (!codes.includes(code)) return;

      try {
        sessionStorage.setItem(LANGUAGE_KEY, code);
      } catch {
        // private mode: the visit just opens in the menu's first language
      }
    };

    keep(wanted);
    i18n.on("languageChanged", keep);

    return () => {
      i18n.off("languageChanged", keep);
    };
  }, [list]);
}
