import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import {
  useParams,
} from "react-router-dom";

import {
  BellRing,
  ChefHat,
  Volume2,
  WifiOff,
} from "lucide-react";

import {
  getApiClient,
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  MenuThemeRoot,
  mediaUrl,
  pickText,
} from "@onsetway/menu-renderer";

import type {
  TFunction,
} from "i18next";

import {
  brandingOf,
  readPublicMenu,
  type PublicMenu,
} from "./guest-api";

import {
  guestChimeUnlocked,
  playGuestChime,
  unlockGuestChime,
} from "./guest-chime";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

import {
  Loading,
  Message,
} from "./guest-ui";

import {
  BOARD_POLL_MS,
  branchIdOf,
  capList,
  EMPTY_BOARD,
  isFlashing,
  nextBoard,
  readBoard,
  UUID,
  type BoardState,
} from "./ready-board-logic";

/*
 * ==========================================
 * ORDER-READY BOARD — /board/:branch
 * ==========================================
 *
 * The TV in the shop (QR v1.0 §1.4): kiosk and
 * takeaway numbers «preparing» on one side,
 * «ready — please collect» on the other. Asks
 * every 4 s while the tab is shown. `:branch`
 * is the branch code (the public menu gives the
 * id, the design and the menu language) or the
 * branch id itself (neutral look).
 */
const BOARD_NAMESPACE = "customer/board";

type BoardT = TFunction<"customer/board">;

function useBoardText(): { t: BoardT; language: string; dir: "rtl" | "ltr"; ready: boolean } {
  const { language, dir } = useGuestText();
  const has = () => i18n.isInitialized && i18n.hasResourceBundle(language, BOARD_NAMESPACE);
  const [done, setDone] = useState<string | null>(null);

  useEffect(() => {
    if (i18n.hasResourceBundle(language, BOARD_NAMESPACE)) return;

    let stop = false;

    void i18n
      .loadNamespaces(BOARD_NAMESPACE)
      .then(() => i18n.loadLanguages(language))
      .catch(() => undefined)
      .finally(() => {
        if (!stop) setDone(language);
      });

    return () => {
      stop = true;
    };
  }, [language]);

  const t = useMemo(() => i18n.getFixedT(language, BOARD_NAMESPACE) as BoardT, [language]);

  return { t, language, dir, ready: done === language || has() };
}

/*
 * Code or id → the board's branch id, plus the
 * public menu when there is one (design, name,
 * languages).
 */
function useBoardBranch(param: string): { branchId: string | null; menu: PublicMenu | null; failed: boolean } {
  const isId = UUID.test(param);
  const [found, setFound] = useState<{ param: string; branchId: string | null; menu: PublicMenu | null; failed: boolean } | null>(null);

  useEffect(() => {
    if (isId || !param) return;

    let stop = false;

    getApiClient()
      .get<unknown>(`/public/menu/${encodeURIComponent(param)}`, { params: { channel: "qr_order" } })
      .then(({ data }) => {
        const branchId = branchIdOf(data);

        if (!stop) setFound({ param, branchId, menu: readPublicMenu(data), failed: !branchId });
      })
      .catch(() => {
        if (!stop) setFound({ param, branchId: null, menu: null, failed: true });
      });

    return () => {
      stop = true;
    };
  }, [isId, param]);

  if (isId) return { branchId: param, menu: null, failed: false };
  if (!param) return { branchId: null, menu: null, failed: true };

  return found?.param === param ? found : { branchId: null, menu: null, failed: false };
}

/*
 * The board: asks now, then every 4 s; stops
 * while the tab is hidden and asks at once when
 * it shows again. A failed ask keeps the last
 * numbers on screen (offline badge).
 */
function useBoard(branchId: string | null, onFresh: (numbers: string[]) => void) {
  const [state, setState] = useState<BoardState>(EMPTY_BOARD);
  const [offline, setOffline] = useState(false);
  const [broken, setBroken] = useState(false);
  const current = useRef<BoardState>(EMPTY_BOARD);
  const freshRef = useRef(onFresh);

  useEffect(() => {
    freshRef.current = onFresh;
  }, [onFresh]);

  useEffect(() => {
    if (!branchId) return;

    let stop = false;
    let busy = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    current.current = EMPTY_BOARD;

    const later = () => {
      clearTimeout(timer);
      if (!stop && !document.hidden) timer = setTimeout(() => void ask(), BOARD_POLL_MS);
    };

    const ask = async () => {
      if (stop || busy || document.hidden) return;

      busy = true;

      try {
        const { data } = await getApiClient().get<unknown>("/public/qr/board", { params: { branch: branchId } });

        if (stop) return;

        const step = nextBoard(current.current, readBoard(data), Date.now());

        current.current = step.state;
        setState(step.state);
        setOffline(false);
        setBroken(false);
        if (step.fresh.length) freshRef.current(step.fresh);
      } catch (error) {
        if (stop) return;

        const failure = toApiError(error);

        // A wrong link (4xx) before anything showed: say so; else keep the numbers.
        if (!current.current.loaded && failure.kind === "http" && failure.status !== null && failure.status < 500 && failure.status !== 429) setBroken(true);
        else setOffline(true);
      } finally {
        busy = false;
        later();
      }
    };

    const onVisible = () => {
      clearTimeout(timer);
      if (!document.hidden) void ask();
    };

    document.addEventListener("visibilitychange", onVisible);
    void ask();

    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [branchId]);

  return { state, offline, broken };
}

function useNow(): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);

    return () => clearInterval(id);
  }, []);

  return now;
}

function NumberTile({ number, ready, flashing }: { number: string; ready: boolean; flashing: boolean }) {
  const base = "flex items-center justify-center rounded-[2vmin] font-extrabold tabular-nums leading-none transition-transform duration-500";
  const look = ready
    ? flashing
      ? "z-10 scale-110 bg-(--mr-primary) text-(--mr-on-primary) shadow-2xl ring-[0.8vmin] ring-(--mr-primary-soft) motion-safe:animate-pulse"
      : "bg-(--mr-primary) text-(--mr-on-primary) shadow-md"
    : "bg-(--mr-surface) text-(--mr-text) ring-1 ring-(--mr-border)";

  return (
    <li
      dir="ltr"
      className={`${base} ${look} ${flashing ? "col-span-2 row-span-2 min-h-[22vmin] text-[clamp(3rem,15vmin,12rem)]" : "min-h-[11vmin] text-[clamp(1.75rem,7vmin,6rem)]"}`}
    >
      <bdi>{number}</bdi>
    </li>
  );
}

function Column({
  title,
  icon,
  numbers,
  ready,
  isOn,
  emptyText,
}: {
  title: string;
  icon: ReactNode;
  numbers: string[];
  ready: boolean;
  isOn: (number: string) => boolean;
  emptyText: string;
}) {
  const { shown, more } = capList(numbers);

  return (
    <section aria-label={title} className={`flex min-h-0 flex-col gap-[2vmin] rounded-[3vmin] p-[2.5vmin] ${ready ? "bg-(--mr-primary-soft)" : "bg-(--mr-surface)"}`}>
      <h2 className="flex items-center gap-[1.5vmin] text-[clamp(1.5rem,5vmin,4rem)] font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>
        <span aria-hidden="true" className="[&>svg]:size-[5vmin]">{icon}</span>
        {title}
        <span className="ms-auto rounded-full bg-(--mr-surface) px-[2vmin] text-[clamp(1rem,3vmin,2.5rem)] tabular-nums text-(--mr-muted)">{numbers.length}</span>
      </h2>
      {shown.length === 0 ? (
        <p className="flex flex-1 items-center justify-center text-center text-[clamp(1.1rem,3.2vmin,2.5rem)] opacity-70">{emptyText}</p>
      ) : (
        <ul className="grid flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(max(9rem,17vmin),1fr))] content-start gap-[1.8vmin] overflow-hidden">
          {shown.map((number) => (
            <NumberTile key={number} number={number} ready={ready} flashing={isOn(number)} />
          ))}
          {more > 0 && (
            <li dir="ltr" className="flex min-h-[11vmin] items-center justify-center rounded-[2vmin] text-[clamp(1.5rem,5vmin,4rem)] font-bold opacity-70">
              +{more}
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

export function ReadyBoard() {
  const { branch = "" } = useParams();
  const { t, language, dir, ready: textReady } = useBoardText();
  const { branchId, menu, failed } = useBoardBranch(branch.trim());
  const [soundOn, setSoundOn] = useState(guestChimeUnlocked);
  const [announce, setAnnounce] = useState("");
  const defaulted = useRef(false);
  const now = useNow();

  const onFresh = useCallback(
    (fresh: string[]) => {
      if (guestChimeUnlocked()) playGuestChime();
      setAnnounce(fresh.map((number) => t("announce", { number })).join(" "));
    },
    [t],
  );

  const { state, offline, broken } = useBoard(branchId, onFresh);
  const branding = useMemo(() => brandingOf(menu?.branding ?? null), [menu?.branding]);

  // The menu's first language, once (a tap on the toggle then sticks).
  useEffect(() => {
    const first = menu?.menu.menu_languages?.[0];

    if (!first || defaulted.current) return;

    defaulted.current = true;
    if (i18n.resolvedLanguage !== first) void i18n.changeLanguage(first);
  }, [menu]);

  // The first tap anywhere turns the sound on (browsers need a tap).
  useEffect(() => {
    if (soundOn) return;

    const unlock = () => {
      if (unlockGuestChime()) setSoundOn(true);
    };

    window.addEventListener("pointerdown", unlock);
    window.addEventListener("keydown", unlock);

    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, [soundOn]);

  const clock = useMemo(() => {
    try {
      return new Intl.DateTimeFormat(`${language}-u-nu-latn`, { hour: "2-digit", minute: "2-digit" }).format(now);
    } catch {
      return new Date(now).toLocaleTimeString();
    }
  }, [language, now]);

  if (!textReady) return <Loading />;

  if (failed || broken) return <Message title={t("cantOpen")} body={t("badBranch")} />;

  if (!branchId || !state.loaded) {
    return offline ? <Message title={t("cantOpen")} body={t("offline")} /> : <Loading />;
  }

  const logo = mediaUrl(branding.logoUrl, MEDIA_BASE);
  const name = pickText(branding.texts.name, language, [language, "ar", "en"]) || menu?.restaurant_name || "";
  const toggle = (menu ? menu.menu.menu_languages : ["ar", "en"]).filter((code) => code === "ar" || code === "en");
  const empty = state.ready.length === 0 && state.preparing.length === 0;

  return (
    <MenuThemeRoot branding={branding} medium="digital" language={language} dir={dir} className="flex h-dvh min-h-0 flex-col gap-[2vmin] overflow-hidden p-[2.5vmin]">
      <header className="flex items-center gap-[2vmin]">
        {logo ? (
          <img src={logo} alt={name} className="h-[9vmin] w-auto max-w-[30vw] object-contain" />
        ) : (
          name && <span className="text-[clamp(1.5rem,5vmin,4rem)] font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{name}</span>
        )}
        <h1 className="sr-only">{t("title")}</h1>
        <div className="ms-auto flex items-center gap-[1.5vmin]">
          {offline && (
            <span role="status" className="flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-[clamp(0.8rem,2vmin,1.25rem)] font-semibold text-amber-900">
              <WifiOff aria-hidden="true" className="size-4" />
              {t("offline")}
            </span>
          )}
          {toggle.length > 1 &&
            toggle.map((code) => (
              <button
                key={code}
                type="button"
                lang={code}
                aria-pressed={code === language}
                onClick={() => void i18n.changeLanguage(code)}
                className={`rounded-full px-[2vmin] py-[0.8vmin] text-[clamp(0.9rem,2.2vmin,1.5rem)] font-bold ring-1 ring-(--mr-border) ${code === language ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface) text-(--mr-text)"}`}
              >
                {SUPPORTED_LANGUAGES.find((entry) => entry.code === code)?.nativeName ?? code}
              </button>
            ))}
          <time dir="ltr" className="text-[clamp(1.25rem,4.5vmin,3.5rem)] font-bold tabular-nums">{clock}</time>
        </div>
      </header>

      {empty ? (
        <main className="flex flex-1 items-center justify-center">
          <p className="text-center text-[clamp(1.75rem,7vmin,5rem)] font-bold opacity-80" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("empty")}</p>
        </main>
      ) : (
        <main className="grid min-h-0 flex-1 grid-rows-2 gap-[2.5vmin] landscape:grid-cols-[2fr_3fr] landscape:grid-rows-1">
          <Column title={t("preparing")} icon={<ChefHat />} numbers={state.preparing} ready={false} isOn={() => false} emptyText={t("nonePreparing")} />
          <Column title={t("ready")} icon={<BellRing />} numbers={state.ready} ready isOn={(number) => isFlashing(state, number, now)} emptyText={t("noneReady")} />
        </main>
      )}

      <p aria-live="polite" className="sr-only">{announce}</p>

      {!soundOn && (
        <p className="pointer-events-none fixed inset-x-0 bottom-[2vmin] mx-auto flex w-fit items-center gap-2 rounded-full bg-black/70 px-4 py-2 text-[clamp(0.85rem,2vmin,1.25rem)] text-white">
          <Volume2 aria-hidden="true" className="size-4" />
          {t("soundHint")}
        </p>
      )}
    </MenuThemeRoot>
  );
}
