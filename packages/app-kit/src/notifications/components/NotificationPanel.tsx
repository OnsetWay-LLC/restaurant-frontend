import {
  useState,
} from "react";

import {
  CheckCheck,
  Settings2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  SegmentedControl,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  toast,
} from "@onsetway/ui";

import {
  NOTIFICATIONS_HREF,
} from "../notification-catalog";

import {
  EMPTY_COUNTS,
  tabCount,
  tabFilters,
  type NotificationTab,
} from "../notification-logic";

import {
  useNotificationCounts,
  useReadAllNotifications,
} from "../notifications.queries";

import {
  useErrorToast,
} from "../../use-error-toast";

import {
  NotificationList,
} from "./NotificationList";

import {
  defaultNavigate,
  type NotificationNavigate,
} from "./notification-ui";

/*
 * The quick panel keeps two tabs (they fit a
 * phone); the centre has them all.
 */
const PANEL_TABS: readonly NotificationTab[] = ["all", "waiting"];

/*
 * ==========================================
 * THE BELL'S PANEL
 * ==========================================
 *
 * A side panel with the latest notifications:
 * All · Waiting for you (with counts), "Mark all as read" for the tab,
 * then "See all notifications" (the centre in
 * «My account») and its settings. Opening one
 * closes the panel and goes there.
 */
export function NotificationPanel({
  open,
  onOpenChange,
  onNavigate = defaultNavigate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate?: NotificationNavigate;
}) {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const showError =
    useErrorToast();

  const counts =
    useNotificationCounts().data ?? EMPTY_COUNTS;

  const readAll =
    useReadAllNotifications();

  const [
    tab,
    setTab,
  ] =
    useState<NotificationTab>("all");

  const go = (href: string) => {
    onOpenChange(false);
    onNavigate(href);
  };

  const filters =
    tabFilters(tab);

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="sm"
        title={t("panel.title")}
        description={counts.unread > 0 ? t("panel.unread", { count: counts.unread }) : t("panel.allRead")}
        closeLabel={t("panel.close")}
      >
        <div className="space-y-3 border-b border-border px-6 py-3">
          <SegmentedControl
            aria-label={t("panel.tabs")}
            dir={i18n.dir()}
            size="sm"
            value={tab}
            onValueChange={(value) => setTab(value as NotificationTab)}
            options={PANEL_TABS.map((entry) => ({
              value: entry,
              label: t(`tabs.${entry}`),
              count: tabCount(entry, counts) || undefined,
            }))}
          />
          <div className="flex justify-end">
            <Button
              size="sm"
              variant="ghost"
              disabled={counts.unread === 0}
              isLoading={readAll.isPending}
              onClick={async () => {
                try {
                  const updated = await readAll.mutateAsync(filters);

                  toast.success(t("actions.markedAllRead", { count: updated }));
                } catch (error) {
                  showError(error);
                }
              }}
            >
              <CheckCheck
                aria-hidden="true"
                className="size-4"
              />
              {t("actions.markAllRead")}
            </Button>
          </div>
        </div>

        <SheetBody className="py-4">
          <NotificationList
            key={tab}
            filters={filters}
            limit={15}
            compact
            emptyTitle={t(`empty.${tab}.title`)}
            emptyHint={t(`empty.${tab}.hint`)}
            onNavigate={go}
          />
        </SheetBody>

        <SheetFooter className="justify-between">
          <Button
            variant="ghost"
            onClick={() => go(`${NOTIFICATIONS_HREF}#settings`)}
          >
            <Settings2
              aria-hidden="true"
              className="size-4"
            />
            {t("panel.settings")}
          </Button>
          <Button onClick={() => go(NOTIFICATIONS_HREF)}>{t("panel.seeAll")}</Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
