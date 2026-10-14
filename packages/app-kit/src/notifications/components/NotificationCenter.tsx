import {
  useEffect,
  useState,
} from "react";

import {
  BellRing,
  CheckCheck,
  Lightbulb,
  Trash2,
  Undo2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  RowActionsMenu,
  SearchBar,
  SegmentedControl,
  Select,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "../../use-error-toast";

import {
  EMPTY_COUNTS,
  tabCount,
  tabFilters,
  type NotificationTab,
} from "../notification-logic";

import {
  useArchiveAllNotifications,
  useNotificationCounts,
  useReadAllNotifications,
  useUnarchiveAllNotifications,
} from "../notifications.queries";

import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationFilters,
} from "../notifications.types";

import {
  NotificationList,
  type NotificationGrouping,
} from "./NotificationList";

import {
  NotificationSettings,
} from "./NotificationSettings";

import {
  defaultNavigate,
  type NotificationNavigate,
} from "./notification-ui";

import {
  NotificationViewerProvider,
} from "./notification-viewer";

const CENTER_TABS: readonly NotificationTab[] = ["all", "unread", "read", "important", "waiting"];

const ALL = "all";

function initialTab(): NotificationTab {
  const asked = new URLSearchParams(window.location.search).get("tab");

  return CENTER_TABS.find((entry) => entry === asked) ?? "all";
}

/*
 * ==========================================
 * NOTIFICATION CENTRE («My account»)
 * ==========================================
 *
 * Contract N-1. Everything important in one
 * place:
 * - tabs with counts: All · Unread · Read ·
 *   Important · Waiting for you (/counts)
 * - search (who, what, branch), group by day
 *   or by kind, filter by kind
 * - "Clear read" (archive-all, read only) with
 *   undo; ⋯: mark all read, clear everything
 * - the list (NotificationList)
 * - the settings on the side (#settings)
 */
export function NotificationCenter({
  onNavigate,
  viewerId,
}: {
  onNavigate?: NotificationNavigate;
  /*
   * The signed-in user (see
   * NotificationViewerProvider).
   */
  viewerId?: string | null;
}) {
  return (
    <NotificationViewerProvider viewerId={viewerId}>
      <CenterBody onNavigate={onNavigate} />
    </NotificationViewerProvider>
  );
}

function CenterBody({
  onNavigate = defaultNavigate,
}: {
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

  const archiveAll =
    useArchiveAllNotifications();

  const unarchiveAll =
    useUnarchiveAllNotifications();

  const [
    tab,
    setTab,
  ] =
    useState<NotificationTab>(initialTab);

  const [
    search,
    setSearch,
  ] =
    useState("");

  const [
    q,
    setQ,
  ] =
    useState("");

  const [
    grouping,
    setGrouping,
  ] =
    useState<NotificationGrouping>("date");

  const [
    category,
    setCategory,
  ] =
    useState<NotificationCategory | typeof ALL>(ALL);

  const [
    cleared,
    setCleared,
  ] =
    useState<{ count: number; at: string } | null>(null);

  const [
    confirmEverything,
    setConfirmEverything,
  ] =
    useState(false);

  /*
   * Search as people type, once they pause.
   */
  useEffect(() => {
    const timer = window.setTimeout(() => setQ(search.trim()), 300);

    return () => window.clearTimeout(timer);
  }, [search]);

  /*
   * Opened from the panel's "Settings".
   */
  useEffect(() => {
    if (window.location.hash === "#settings") {
      document.getElementById("settings")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }, []);

  const filters: NotificationFilters = {
    ...tabFilters(tab),
    ...(category !== ALL ? { category } : {}),
    ...(q ? { q } : {}),
  };

  const clear = async (includeUnread: boolean) => {
    try {
      const result = await archiveAll.mutateAsync({ filters, includeUnread });

      if (result.archived > 0 && result.archivedAt) {
        setCleared({ count: result.archived, at: result.archivedAt });
      } else {
        toast.info(t("actions.nothingToClear"));
      }
    } catch (error) {
      showError(error);
    }
  };

  const filtered =
    Boolean(q) || category !== ALL;

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <section className="min-w-0 space-y-4 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-0.5">
            <h2 className="flex items-center gap-2 type-section-title font-bold text-fg">
              {t("center.title")}
              {counts.unread > 0 && (
                <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-brand-primary px-2 type-caption font-bold tabular-nums text-action-primary-fg">
                  {counts.unread}
                </span>
              )}
            </h2>
            <p className="type-body-sm text-fg-secondary">{t("center.description")}</p>
          </div>
          <SearchBar
            value={search}
            onValueChange={setSearch}
            placeholder={t("center.search")}
            searchLabel={t("center.search")}
            clearLabel={t("center.clearSearch")}
            size="sm"
            className="w-full lg:w-72"
          />
        </div>

        <div className="scrollbar-none -mx-1 overflow-x-auto px-1">
          <div className="min-w-max">
            <SegmentedControl
              aria-label={t("center.tabs")}
              dir={i18n.dir()}
              size="sm"
              value={tab}
              onValueChange={(value) => {
                setTab(value as NotificationTab);
                setCleared(null);
              }}
              options={CENTER_TABS.map((entry) => ({
                value: entry,
                label: t(`tabs.${entry}`),
                count: tabCount(entry, counts),
              }))}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <FormField
            id="notifications-group"
            label={t("center.groupBy")}
            className="w-full gap-1 sm:w-44"
          >
            <Select
              aria-label={t("center.groupBy")}
              dir={i18n.dir()}
              value={grouping}
              onValueChange={(value) => setGrouping(value as NotificationGrouping)}
              options={[
                { value: "date", label: t("center.byDate") },
                { value: "category", label: t("center.byCategory") },
              ]}
            />
          </FormField>
          <FormField
            id="notifications-category"
            label={t("center.filter")}
            className="w-full gap-1 sm:w-56"
          >
            <Select
              aria-label={t("center.filter")}
              dir={i18n.dir()}
              value={category}
              onValueChange={(value) => setCategory(value as NotificationCategory | typeof ALL)}
              options={[
                { value: ALL, label: t("center.allKinds") },
                ...NOTIFICATION_CATEGORIES.map((entry) => ({
                  value: entry,
                  label: counts.byCategory[entry]
                    ? t("center.kindWithUnread", { kind: t(`categories.${entry}.label`), count: counts.byCategory[entry] })
                    : t(`categories.${entry}.label`),
                })),
              ]}
            />
          </FormField>

          <div className="ms-auto flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={archiveAll.isPending}
              disabled={counts.read === 0}
              onClick={() => {
                void clear(false);
              }}
            >
              <Trash2
                aria-hidden="true"
                className="size-4"
              />
              {t("actions.clearRead")}
            </Button>
            <RowActionsMenu
              dir={i18n.dir()}
              label={t("actions.more")}
              items={[
                {
                  id: "read-all",
                  label: t("actions.markAllRead"),
                  icon: <CheckCheck />,
                  disabled: counts.unread === 0,
                  onSelect: async () => {
                    try {
                      const updated = await readAll.mutateAsync(filters);

                      toast.success(t("actions.markedAllRead", { count: updated }));
                    } catch (error) {
                      showError(error);
                    }
                  },
                },
                {
                  id: "clear-everything",
                  label: t("actions.clearEverything"),
                  icon: <Trash2 />,
                  destructive: true,
                  separatorBefore: true,
                  disabled: counts.all === 0,
                  onSelect: () => setConfirmEverything(true),
                },
              ]}
            />
          </div>
        </div>

        {cleared && (
          <InfoBanner
            tone="neutral"
            icon={<Trash2 />}
            title={t("actions.cleared", { count: cleared.count })}
            action={
              <Button
                size="sm"
                variant="outline"
                isLoading={unarchiveAll.isPending}
                onClick={async () => {
                  try {
                    await unarchiveAll.mutateAsync(cleared.at);
                    setCleared(null);
                  } catch (error) {
                    showError(error);
                  }
                }}
              >
                <Undo2
                  aria-hidden="true"
                  className="size-4 rtl:-scale-x-100"
                />
                {t("list.undo")}
              </Button>
            }
          />
        )}

        <NotificationList
          key={`${tab}-${category}-${q}`}
          filters={filters}
          grouping={grouping}
          emptyTitle={filtered ? t("empty.filtered.title") : t(`empty.${tab}.title`)}
          emptyHint={filtered ? t("empty.filtered.hint") : t(`empty.${tab}.hint`)}
          onNavigate={onNavigate}
        />
      </section>

      <aside className="space-y-4">
        <NotificationSettings />
        <div className="flex gap-3 rounded-[1.25rem] border border-border bg-brand-soft/50 p-4">
          <span
            aria-hidden="true"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-surface text-brand-primary [&>svg]:size-4"
          >
            <Lightbulb />
          </span>
          <div className="space-y-0.5">
            <p className="type-body-sm font-semibold text-fg">{t("center.tipTitle")}</p>
            <p className="type-caption text-fg-secondary">{t("center.tip")}</p>
          </div>
        </div>
        <p className="flex items-start gap-2 px-1 type-caption text-fg-muted">
          <BellRing
            aria-hidden="true"
            className="mt-0.5 size-3.5 shrink-0"
          />
          {t("center.refreshNote")}
        </p>
      </aside>

      <ConfirmDialog
        open={confirmEverything}
        onOpenChange={setConfirmEverything}
        title={t("actions.clearEverythingTitle")}
        description={t("actions.clearEverythingDescription")}
        cancelLabel={t("actions.cancel")}
        confirmLabel={t("actions.clearEverything")}
        confirmVariant="destructive"
        onConfirm={async () => {
          await clear(true);
        }}
      />
    </div>
  );
}
