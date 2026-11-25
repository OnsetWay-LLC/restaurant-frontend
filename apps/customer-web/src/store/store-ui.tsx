import {
  useEffect,
  type ReactNode,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  Info,
  TriangleAlert,
  UserRound,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  MenuThemeRoot,
  mediaUrl,
  pickText,
  type MenuBranding,
} from "@onsetway/menu-renderer";

import {
  MEDIA_BASE,
} from "../guest-text";

import {
  i18n,
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import {
  rememberedBranch,
  useSession,
  useStoreLanguage,
} from "./store-hooks";

import {
  useStoreText,
} from "./store-text";

/*
 * ==========================================
 * ONLINE STORE — SHARED PIECES
 * ==========================================
 *
 * Every store page wears the restaurant's
 * published menu look (logo, colors, fonts),
 * like the table QR and the public menu.
 */
/*
 * A store page: the restaurant's header, the
 * page itself scrolling inside, an optional
 * sticky footer (the order button).
 */
export function StoreShell({
  branding,
  name,
  title,
  back,
  footer,
  children,
  wide = false,
  languages,
}: {
  languages?: readonly string[];
  branding: MenuBranding;
  name: string;
  title?: string;
  back?: string | (() => void);
  footer?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const { t, language, dir } = useStoreText();
  const navigate = useNavigate();
  const logo = mediaUrl(branding.logoUrl, MEDIA_BASE);
  const shown = pickText(branding.texts.name, language, [language, "ar", "en"]) || name;
  const session = useSession();
  const Back = dir === "rtl" ? ArrowRight : ArrowLeft;

  // the menu's languages only (menu branding); the switch shows the other one
  useStoreLanguage(languages);
  const other = languages && languages.length > 1 ? (languages[(languages.indexOf(language) + 1) % languages.length] ?? languages[0]) : null;
  const otherName = other ? (SUPPORTED_LANGUAGES.find((entry) => entry.code === other)?.nativeName ?? other) : null;

  useEffect(() => {
    const before = document.title;

    document.title = [title, shown].filter(Boolean).join(" · ");

    return () => {
      document.title = before;
    };
  }, [title, shown]);

  return (
    <MenuThemeRoot branding={branding} medium="digital" language={language} dir={dir} className="@container relative isolate flex h-full flex-col overflow-hidden">
      <header className="z-10 flex h-16 shrink-0 items-center gap-2 border-b border-(--mr-border) bg-(--mr-bg)/95 px-3 backdrop-blur">
        {back && (
          <button
            type="button"
            aria-label={t("nav.back")}
            onClick={() => (typeof back === "string" ? navigate(back) : back())}
            className="flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-(--mr-primary-soft)"
          >
            <Back aria-hidden="true" className="size-5" />
          </button>
        )}
        <Link to={rememberedBranch() ? `/order/${encodeURIComponent(rememberedBranch() ?? "")}` : "/order"} className="flex min-w-0 flex-1 items-center gap-2">
          {logo ? <img src={logo} alt="" className="size-9 shrink-0 rounded-full object-contain" /> : null}
          <span className="min-w-0">
            <span className="block truncate font-bold leading-tight" style={{ fontFamily: "var(--mr-font-brand)" }}>{shown}</span>
            {title && <span className="block truncate text-xs text-(--mr-muted)">{title}</span>}
          </span>
        </Link>
        {other && otherName && (
          <button
            type="button"
            lang={other}
            onClick={() => void i18n.changeLanguage(other)}
            className="flex h-11 shrink-0 items-center rounded-full px-3 text-sm font-semibold ring-1 ring-(--mr-border) hover:bg-(--mr-primary-soft)"
          >
            {otherName}
          </button>
        )}
        <Link
          to="/order/account"
          aria-label={session?.kind === "customer" ? t("nav.account") : t("nav.signIn")}
          className="flex h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-semibold ring-1 ring-(--mr-border) hover:bg-(--mr-primary-soft)"
        >
          <UserRound aria-hidden="true" className="size-4" />
          <span className="max-w-24 truncate">{session?.kind === "customer" ? session.customer?.name || t("nav.account") : t("nav.signIn")}</span>
        </Link>
      </header>
      <div className="mr-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <main className={`mx-auto w-full ${wide ? "max-w-3xl" : "max-w-xl"} space-y-5 px-4 pt-5 pb-10`}>{children}</main>
      </div>
      {footer && <div className="shrink-0 border-t border-(--mr-border) bg-(--mr-bg) px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">{footer}</div>}
    </MenuThemeRoot>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-3 rounded-(--mr-r) bg-(--mr-surface) p-4 ring-1 ring-(--mr-border)">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Notice({ tone = "info", children, action }: { tone?: "info" | "warn" | "error" | "ok"; children: ReactNode; action?: ReactNode }) {
  const Icon = tone === "error" ? CircleAlert : tone === "warn" ? TriangleAlert : Info;
  const look =
    tone === "error"
      ? "bg-red-50 text-red-900 ring-red-200 dark:bg-red-950/40 dark:text-red-100 dark:ring-red-900"
      : tone === "warn"
        ? "bg-amber-50 text-amber-950 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-100 dark:ring-amber-900"
        : tone === "ok"
          ? "bg-emerald-50 text-emerald-950 ring-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-100 dark:ring-emerald-900"
          : "bg-(--mr-primary-soft) text-(--mr-primary-text) ring-transparent";

  return (
    <div role={tone === "error" ? "alert" : "status"} className={`flex items-start gap-2.5 rounded-2xl p-3 text-sm ring-1 ${look}`}>
      <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 space-y-2">
        <div>{children}</div>
        {action}
      </div>
    </div>
  );
}

export function Skeleton({ className = "" }: { className?: string }) {
  return <div aria-hidden="true" className={`animate-pulse rounded-2xl bg-(--mr-border)/60 ${className}`} />;
}

export function PageSkeleton() {
  const { t } = useStoreText();

  return (
    <div role="status" aria-label={t("common.loading")} className="mx-auto w-full max-w-xl space-y-4 p-4">
      <Skeleton className="h-16" />
      <Skeleton className="h-28" />
      <Skeleton className="h-28" />
      <Skeleton className="h-40" />
    </div>
  );
}

export const fieldClass = "h-12 w-full rounded-2xl bg-(--mr-bg) px-4 ring-1 ring-(--mr-border) outline-none focus:ring-2 focus:ring-(--mr-primary)";
export const primaryClass =
  "flex h-14 w-full items-center justify-center gap-2 rounded-full bg-(--mr-primary) px-6 text-lg font-bold text-(--mr-on-primary) shadow-md transition active:scale-[0.98] disabled:opacity-50 disabled:active:scale-100";
export const softClass = "inline-flex h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold ring-1 ring-(--mr-border) hover:bg-(--mr-primary-soft) disabled:opacity-50";

export function Choice({ selected, onClick, children, disabled = false }: { selected: boolean; onClick: () => void; children: ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      disabled={disabled}
      onClick={onClick}
      className={`flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-bold transition disabled:opacity-40 ${selected ? "bg-(--mr-primary) text-(--mr-on-primary) shadow" : "bg-(--mr-bg) ring-1 ring-(--mr-border)"}`}
    >
      {children}
    </button>
  );
}
