import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  Search,
  X,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  SUPPORTED_LANGUAGES,
  useTranslation,
} from "@onsetway/i18n";

import {
  searchNavigation,
  type NavigationMatch,
} from "../navigation/search-navigation";

import type {
  NavigationItem,
} from "../navigation";

/*
 * ==========================================
 * SIDEBAR SEARCH
 * ==========================================
 *
 * A box above the menu: type a page's name
 * («الأصناف», «الورديات») and the menu shows
 * only the matching pages, with their
 * section. Enter opens the first one, Esc
 * clears, Ctrl+K (⌘K) jumps here from
 * anywhere. With nothing typed the normal
 * menu (`children`) shows.
 */
export function SidebarSearch({
  navigation,
  onNavigate,
  children,
}: {
  navigation: readonly NavigationItem[];
  onNavigate?: () => void;
  children: ReactNode;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/common",
    );

  /*
   * Page names in every language, so «items»
   * or «Artikel» finds «الأصناف». Loaded the
   * first time the box is used.
   */
  const [
    allLoaded,
    setAllLoaded,
  ] =
    useState(false);

  const loadAll =
    () => {
      if (allLoaded) return;

      void i18n
        .loadLanguages(SUPPORTED_LANGUAGES.map((language) => language.code))
        .then(() => i18n.loadNamespaces("restaurant/common"))
        .then(() => setAllLoaded(true));
    };

  const translators =
    allLoaded ? SUPPORTED_LANGUAGES.map((language) => i18n.getFixedT(language.code, "restaurant/common")) : [];

  const aliasesOf =
    (key: string): string[] => translators.map((translate) => translate(key)).filter((text) => text && text !== key);

  const navigate =
    useNavigate();

  const input =
    useRef<HTMLInputElement>(null);

  const [
    query,
    setQuery,
  ] =
    useState("");

  const matches =
    searchNavigation(navigation, query, (key) => t(key), (key) => t(`navigation.sections.${key}`), aliasesOf);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        input.current?.focus();
        input.current?.select();
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const open =
    (match: NavigationMatch) => {
      setQuery("");
      onNavigate?.();

      if (match.external) {
        window.location.assign(match.path);

        return;
      }

      navigate(match.path);
    };

  const searching =
    query.trim() !== "";

  return (
    <>
      <div className="relative mb-3">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-sidebar-fg/70"
        />
        <input
          ref={input}
          type="search"
          value={query}
          aria-label={t("navigation.search.label")}
          placeholder={t("navigation.search.placeholder")}
          onFocus={loadAll}
          onChange={(event) => {
            loadAll();
            setQuery(event.target.value);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setQuery("");
            }

            if (event.key === "Enter" && matches[0]) {
              event.preventDefault();
              open(matches[0]);
            }
          }}
          className="
            h-10
            w-full
            rounded-button
            border
            border-sidebar-border
            bg-white/5
            ps-9
            pe-9
            type-body-sm
            text-sidebar-fg-active
            placeholder:text-sidebar-fg/60
            outline-none
            transition-colors
            focus:border-sidebar-accent
            focus:bg-white/10
            [&::-webkit-search-cancel-button]:hidden
          "
        />
        {searching && (
          <button
            type="button"
            aria-label={t("navigation.search.clear")}
            onClick={() => {
              setQuery("");
              input.current?.focus();
            }}
            className="absolute end-2 top-1/2 inline-flex size-7 -translate-y-1/2 items-center justify-center rounded-button text-sidebar-fg hover:bg-white/10 hover:text-sidebar-fg-active"
          >
            <X
              aria-hidden="true"
              className="size-4"
            />
          </button>
        )}
      </div>

      {searching ? (
        <div
          role="region"
          aria-live="polite"
          aria-label={t("navigation.search.results")}
          className="space-y-1"
        >
          {matches.length === 0 ? (
            <p className="px-3 py-2 type-body-sm text-sidebar-fg/70">{t("navigation.search.none", { query: query.trim() })}</p>
          ) : (
            matches.map((match) => {
              const Icon = match.icon;

              return (
                <Link
                  key={match.key}
                  to={match.path}
                  onClick={(event) => {
                    event.preventDefault();
                    open(match);
                  }}
                  className="flex items-center gap-3 rounded-button px-3 py-2 text-sidebar-fg transition-colors hover:bg-white/5 hover:text-sidebar-fg-active focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                >
                  <Icon
                    aria-hidden="true"
                    className="size-5 shrink-0"
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate type-body">{match.label}</span>
                    {match.section && <span className="block truncate type-caption text-sidebar-fg/60">{match.section}</span>}
                  </span>
                </Link>
              );
            })
          )}
        </div>
      ) : (
        children
      )}
    </>
  );
}
