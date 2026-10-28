import {
  ArchiveX,
  ArrowLeftRight,
  BadgeCheck,
  BellOff,
  Boxes,
  CalendarCheck,
  CalendarClock,
  CalendarX,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  Clock3,
  ExternalLink,
  FileClock,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Gavel,
  Gift,
  HandCoins,
  Inbox,
  KeyRound,
  Landmark,
  ListChecks,
  Mail,
  MailOpen,
  Megaphone,
  PackageX,
  PencilLine,
  ReceiptText,
  ShieldAlert,
  Timer,
  TrendingUp,
  TriangleAlert,
  Truck,
  UserCog,
  UserRound,
  Wallet,
  Warehouse,
} from "lucide-react";

import {
  Fragment,
  useState,
  type ReactNode,
} from "react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  NotificationItem,
  NotificationTag,
  RowActionsMenu,
  toast,
  type RowActionItem,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "../../use-error-toast";

import {
  notificationCount,
  notificationHref,
  notificationLook,
  typeKey,
  type NotificationIcon,
} from "../notification-catalog";

import {
  announcementText,
  isWaiting,
  notificationDetailParts,
  notificationTime,
} from "../notification-logic";

import {
  useMuteNotificationType,
  useNotificationAction,
} from "../notifications.queries";

import type {
  AppNotification,
} from "../notifications.types";

import {
  useNotificationViewer,
} from "./notification-viewer";

import {
  AnnouncementSheet,
} from "./AnnouncementSheet";

export const NOTIFICATION_ICONS: Record<NotificationIcon, ReactNode> = {
  approval: <ClipboardCheck />,
  leave: <CalendarClock />,
  leaveDone: <CalendarCheck />,
  leaveRejected: <CalendarX />,
  shortLeave: <Timer />,
  correction: <PencilLine />,
  overtime: <Clock3 />,
  swap: <ArrowLeftRight />,
  advance: <HandCoins />,
  discipline: <Gavel />,
  incentive: <Gift />,
  payslip: <ReceiptText />,
  payroll: <Wallet />,
  payrollProblem: <TriangleAlert />,
  review: <TrendingUp />,
  attendance: <Fingerprint />,
  absence: <CalendarX />,
  shift: <CalendarClock />,
  sheet: <FileSpreadsheet />,
  document: <FileClock />,
  contract: <FileText />,
  inventory: <Boxes />,
  outOfStock: <PackageX />,
  batch: <Boxes />,
  warehouse: <Warehouse />,
  count: <ListChecks />,
  voucher: <ClipboardList />,
  transfer: <Truck />,
  accounting: <Landmark />,
  security: <ShieldAlert />,
  login: <KeyRound />,
  role: <UserCog />,
  user: <UserRound />,
  announcement: <Megaphone />,
  digest: <Inbox />,
};

/*
 * Where a link goes: a route of this app
 * (router) or another app (page load).
 */
export type NotificationNavigate = (href: string) => void;

export const defaultNavigate: NotificationNavigate = (href) => {
  window.location.assign(href);
};

/*
 * A link this app's router can open: the path
 * for the router, or null (another app → a
 * page load through the Gateway).
 */
export type RouteOf = (href: string) => string | null;

/*
 * The restaurant app: everything under its
 * basename (/apps/restaurant/x → /x).
 */
export function underBase(appBase: string): RouteOf {
  const base = appBase.replace(/\/+$/, "");

  return (href) =>
    href === base || href.startsWith(`${base}/`) || href.startsWith(`${base}?`) ? href.slice(base.length) || "/" : null;
}

/*
 * Platform-web: «My account» and the apps
 * page are its own routes; /apps/<app> isn't.
 */
export function platformRoutes(href: string): string | null {
  const path = href.split(/[?#]/)[0];

  return path === "/apps" || path === "/account" || path.startsWith("/account/") ? href : null;
}

export function createNotificationNavigate(
  routeOf: RouteOf,
  routerNavigate: (path: string) => void,
): NotificationNavigate {
  return (href) => {
    const route = routeOf(href);

    if (route !== null) {
      routerNavigate(route);

      return;
    }

    window.location.assign(href);
  };
}

/*
 * The sentence for one notification, in the
 * user's language: the title from its type
 * (or the group's "3 … waiting for you"),
 * and one line of details from its params.
 * Unknown types fall back to their category.
 */
export function useNotificationText() {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  return (n: AppNotification) => {
    const key = typeKey(n.type);
    const known = i18n.exists(`${key}.title`, { ns: "notifications" });
    const count = notificationCount(n);

    const announcement = announcementText(n);

    const title = announcement
      ? announcement.title
      : count > 1 && i18n.exists(`${key}.group`, { ns: "notifications", count })
        ? t(`${key}.group`, { count })
        : known
          ? t(`${key}.title`)
          : t(`categories.${n.category}.fallback`);

    const details = notificationDetailParts(n, locale, {
      days: (count, days) => t("details.days", { count, days }),
      excess: (count, days) => t("details.excess", { count, days }),
      reason: (reason) => t("details.reason", { reason }),
      duration: (hours, minutes, format) => {
        const h = hours > 0 ? t("details.hours", { count: hours, value: format(hours) }) : "";
        const m = minutes > 0 ? t("details.minutes", { count: minutes, value: format(minutes) }) : "";

        return h && m ? t("details.hoursAndMinutes", { hours: h, minutes: m }) : h || m;
      },
      employees: (count, value) => t("details.employees", { count, value }),
      term: (group, value) => {
        const termKey = `details.${group}.${value}`;

        return i18n.exists(termKey, { ns: "notifications" }) ? t(termKey) : null;
      },
      withComment: t("details.withComment"),
      lines: (count, value) => t("details.lines", { count, value }),
      branches: (count, value) => t("details.branches", { count, value }),
      route: (from, to) => t("details.route", { from, to }),
      stock: (qty, level, unit) => (unit ? t("details.stock", { qty, level, unit }) : t("details.stockNoUnit", { qty, level })),
      until: (when) => t("details.until", { when }),
      daysLeft: (days) =>
        days === 0
          ? t("details.today")
          : days > 0
            ? t("details.daysLeft", { count: days, value: new Intl.NumberFormat(locale).format(days) })
            : t("details.daysAgo", { count: -days, value: new Intl.NumberFormat(locale).format(-days) }),
      waiting: (hours) => t("details.waiting", { count: hours, value: new Intl.NumberFormat(locale).format(hours) }),
    });

    return { title, details };
  };
}

/*
 * One notification row with its tags and ⋯
 * menu. Opening it marks it read, then goes
 * where it points.
 */
export function NotificationRow({
  notification: n,
  onNavigate = defaultNavigate,
  onArchived,
  compact = false,
}: {
  notification: AppNotification;
  onNavigate?: NotificationNavigate;
  /*
   * After "Remove" — the page shows an undo.
   */
  onArchived?: (n: AppNotification) => void;
  compact?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const write =
    useNotificationText();

  const viewerId =
    useNotificationViewer();

  /*
   * An announcement opens here (read whole),
   * not somewhere else.
   */
  const [
    reading,
    setReading,
  ] =
    useState(false);

  const act =
    useNotificationAction();

  const mute =
    useMuteNotificationType();

  const showError =
    useErrorToast();

  const { title, details } =
    write(n);

  const look =
    notificationLook(n);

  const time =
    notificationTime(n.createdAt, locale);

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch (error) {
      showError(error);
    }
  };

  const open = () => {
    if (!n.read) {
      act.mutate({ id: n.id, action: "read" });
    }

    if (announcementText(n)) {
      setReading(true);

      return;
    }

    onNavigate(notificationHref(n, viewerId));
  };

  const items: RowActionItem[] = [
    {
      id: "open",
      label: t("item.open"),
      icon: <ExternalLink />,
      onSelect: open,
    },
    n.read
      ? {
          id: "unread",
          label: t("item.markUnread"),
          icon: <Mail />,
          onSelect: () => void run(() => act.mutateAsync({ id: n.id, action: "unread" })),
        }
      : {
          id: "read",
          label: t("item.markRead"),
          icon: <MailOpen />,
          onSelect: () => void run(() => act.mutateAsync({ id: n.id, action: "read" })),
        },
    {
      id: "mute",
      label: t("item.muteType"),
      icon: <BellOff />,
      onSelect: () =>
        void run(async () => {
          await mute.mutateAsync({ type: n.type, muted: true });
          toast.info(t("item.muted"), { description: t("item.mutedHint") });
        }),
    },
    {
      id: "archive",
      label: t("item.remove"),
      icon: <ArchiveX />,
      destructive: true,
      separatorBefore: true,
      onSelect: () =>
        void run(async () => {
          await act.mutateAsync({ id: n.id, action: "archive" });
          onArchived?.(n);
        }),
    },
  ];

  const tags = (
    <>
      {n.priority === "urgent" && !n.resolved && (
        <NotificationTag
          tone="danger"
          icon={<TriangleAlert aria-hidden="true" />}
        >
          {t("item.important")}
        </NotificationTag>
      )}
      {isWaiting(n) && <NotificationTag tone="warning">{t("item.waiting")}</NotificationTag>}
      {n.resolved && (
        <NotificationTag
          tone="success"
          icon={<CircleCheck aria-hidden="true" />}
        >
          {t("item.done")}
        </NotificationTag>
      )}
      {n.read && !n.resolved && !compact && (
        <NotificationTag icon={<BadgeCheck aria-hidden="true" />}>{t("item.read")}</NotificationTag>
      )}
    </>
  );

  return (
    <>
      <NotificationItem
        compact={compact}
        unread={!n.read}
        unreadLabel={t("item.unread")}
        muted={n.resolved}
        icon={NOTIFICATION_ICONS[look.icon]}
        tone={look.tone}
        title={title}
        description={
          details.length > 0
            ? details.map((part, index) => (
                <Fragment key={index}>
                  {index > 0 && " · "}
                  <bdi>{part}</bdi>
                </Fragment>
              ))
            : undefined
        }
        time={time.short}
        timeTitle={time.full}
        tags={tags}
        onOpen={open}
        menu={
          <RowActionsMenu
            dir={i18n.dir()}
            label={t("item.actionsFor", { title })}
            items={items}
          />
        }
      />

      {reading && (
        <AnnouncementSheet
          notification={n}
          onOpenChange={(open) => {
            if (!open) setReading(false);
          }}
        />
      )}
    </>
  );
}
