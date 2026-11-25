import type {
  ReactNode,
} from "react";

import {
  Loader2,
} from "lucide-react";

import {
  MenuThemeRoot,
  mediaUrl,
  pickText,
  type MenuBranding,
} from "@onsetway/menu-renderer";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

/*
 * ==========================================
 * GUEST — SHARED PIECES
 * ==========================================
 */
/*
 * A full screen in the restaurant's own colors,
 * fonts and logo.
 */
export function GuestFrame({
  branding,
  name,
  children,
  large = false,
  reach = false,
}: {
  branding: MenuBranding;
  name: string;
  children: ReactNode;
  large?: boolean;

  /*
   * Phone-first, one hand: on a phone the
   * actions sit low, where the thumb reaches
   * (centred again from a tablet's width).
   */
  reach?: boolean;
}) {
  const { language, dir } = useGuestText();
  const logo = mediaUrl(branding.logoUrl, MEDIA_BASE);

  // The menu's own name from the branding first, like the menu shows it.
  const shown = pickText(branding.texts.name, language, [language, "ar", "en"]) || name;

  return (
    <MenuThemeRoot
      branding={branding}
      medium="digital"
      language={language}
      dir={dir}
      className={`flex min-h-full flex-col items-center px-6 ${reach ? "pt-8 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:py-10" : "py-10"}`}
    >
      <header className="flex flex-col items-center gap-3 text-center">
        {logo ? (
          <img src={logo} alt={shown} className={`${large ? "h-40" : "h-24"} w-auto object-contain`} />
        ) : (
          <span className={`${large ? "text-5xl" : "text-3xl"} font-bold`} style={{ fontFamily: "var(--mr-font-heading)" }}>{shown}</span>
        )}
      </header>
      <main className={`flex w-full max-w-md flex-1 flex-col items-center gap-4 ${reach ? "justify-end pt-6 sm:justify-center sm:pt-0" : "justify-center"}`}>{children}</main>
    </MenuThemeRoot>
  );
}

export function Loading() {
  return (
    <div className="flex min-h-full items-center justify-center" role="status">
      <Loader2 aria-hidden="true" className="size-8 animate-spin text-neutral-400" />
    </div>
  );
}

/*
 * A plain message on a calm screen (no
 * branding yet, or it failed to load).
 */
export function Message({
  title,
  body,
  action,
}: {
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  const { dir, language } = useGuestText();

  return (
    <div dir={dir} lang={language} className="flex min-h-full flex-col items-center justify-center gap-3 bg-white px-8 text-center text-neutral-900">
      <h1 className="text-2xl font-bold">{title}</h1>
      {body && <p className="text-neutral-600">{body}</p>}
      {action}
    </div>
  );
}

export function BigButton({
  icon,
  label,
  hint,
  onClick,
  tone = "primary",
}: {
  icon: ReactNode;
  label: string;
  hint?: string;
  onClick: () => void;
  tone?: "primary" | "soft";
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center gap-4 rounded-3xl p-5 text-start shadow-md transition active:scale-[0.98] ${tone === "primary" ? "bg-(--mr-primary) text-(--mr-on-primary)" : "bg-(--mr-surface) ring-1 ring-(--mr-border)"}`}
    >
      <span className={`flex size-14 shrink-0 items-center justify-center rounded-2xl ${tone === "primary" ? "bg-white/20" : "bg-(--mr-primary-soft) text-(--mr-primary-text)"}`}>{icon}</span>
      <span className="min-w-0">
        <span className="block text-xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{label}</span>
        {hint && <span className="block text-sm opacity-80">{hint}</span>}
      </span>
    </button>
  );
}
