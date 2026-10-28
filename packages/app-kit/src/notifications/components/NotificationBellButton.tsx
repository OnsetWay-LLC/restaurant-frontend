import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  NotificationBell,
  toast,
} from "@onsetway/ui";

import {
  isQuietNow,
} from "../notification-logic";

import {
  useNotificationCounts,
  useNotificationPreferences,
  useNotificationStream,
} from "../notifications.queries";

import {
  NotificationPanel,
} from "./NotificationPanel";

import {
  defaultNavigate,
  type NotificationNavigate,
} from "./notification-ui";

import {
  NotificationViewerProvider,
} from "./notification-viewer";

/*
 * ==========================================
 * THE BELL (every top bar)
 * ==========================================
 *
 * Opens the tab's live connection (N-4): the
 * unread count in the bubble changes the
 * moment something happens. If it is down,
 * GET /notifications/counts every minute and
 * when the user comes back to the tab. When
 * the number of important ones goes up, the
 * bell rings once and a short message says so
 * (not on the first load, not in the user's
 * quiet hours). Opens NotificationPanel.
 */
export function NotificationBellButton({
  onNavigate = defaultNavigate,
  className,
  viewerId,
}: {
  onNavigate?: NotificationNavigate;
  className?: string;
  /*
   * The signed-in user (see
   * NotificationViewerProvider).
   */
  viewerId?: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  useNotificationStream();

  const counts =
    useNotificationCounts();

  const quietHours =
    useNotificationPreferences().data?.quietHours;

  const [
    open,
    setOpen,
  ] =
    useState(false);

  const [
    ringing,
    setRinging,
  ] =
    useState(false);

  const urgent =
    counts.data?.urgent;

  const lastUrgent =
    useRef<number | null>(null);

  useEffect(() => {
    if (urgent === undefined) {
      return;
    }

    const before = lastUrgent.current;

    lastUrgent.current = urgent;

    if (before === null || urgent <= before) {
      return;
    }

    if (quietHours && isQuietNow(quietHours)) {
      return;
    }

    setRinging(true);
    toast.warning(t("bell.urgentArrived", { count: urgent - before }), {
      description: t("bell.urgentHint"),
    });

    const timer = window.setTimeout(() => setRinging(false), 2_000);

    return () => window.clearTimeout(timer);
  }, [urgent, t, quietHours]);

  const unread =
    counts.data?.unread ?? 0;

  return (
    <NotificationViewerProvider viewerId={viewerId}>
      <NotificationBell
        count={unread}
        ringing={ringing}
        label={unread > 0 ? t("bell.labelUnread", { count: unread }) : t("bell.label")}
        aria-haspopup="dialog"
        aria-expanded={open}
        data-state={open ? "open" : "closed"}
        onClick={() => setOpen(true)}
        className={className}
      />

      <NotificationPanel
        open={open}
        onOpenChange={setOpen}
        onNavigate={onNavigate}
      />
    </NotificationViewerProvider>
  );
}
