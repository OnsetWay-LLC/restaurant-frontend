import {
  useMemo,
} from "react";

import {
  Bell,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  createNotificationNavigate,
  NotificationCenter,
  platformRoutes,
} from "@onsetway/app-kit";

import {
  useAuthSession,
} from "@onsetway/auth";

import {
  useTranslation,
} from "@onsetway/i18n";

/*
 * ==========================================
 * «MY ACCOUNT» › NOTIFICATIONS
 * /account/notifications (#settings)
 * ==========================================
 *
 * Every signed-in user (employee or not): the
 * notification centre and its settings
 * (contract N-1). Restaurant links open the
 * restaurant app; «My account» links stay
 * here.
 */
export function NotificationsSection() {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const navigate =
    useNavigate();

  /*
   * The signed-in user: a notification about
   * them (their account locked) opens their own
   * page, not the admin one.
   */
  const viewerId =
    useAuthSession()?.user.id ?? null;
  const onNavigate =
    useMemo(
      () => createNotificationNavigate(platformRoutes, (path) => navigate(path)),
      [navigate],
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-primary ring-1 ring-brand-primary/15 [&>svg]:size-6"
        >
          <Bell />
        </span>
        <div className="min-w-0 space-y-0.5">
          <h1 className="type-page-title font-bold text-fg">{t("page.title")}</h1>
          <p className="type-body text-fg-secondary">{t("page.description")}</p>
        </div>
      </div>

      <NotificationCenter
        onNavigate={onNavigate}
        viewerId={viewerId}
      />
    </div>
  );
}
