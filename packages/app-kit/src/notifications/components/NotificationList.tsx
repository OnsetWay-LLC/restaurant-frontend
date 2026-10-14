import {
  useMemo,
  useState,
} from "react";

import {
  BellRing,
  Undo2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  NotificationGroup,
  Skeleton,
} from "@onsetway/ui";

import {
  groupByCategory,
  groupByDay,
} from "../notification-logic";

import {
  useNotificationAction,
  useNotificationList,
} from "../notifications.queries";

import type {
  AppNotification,
  NotificationFilters,
} from "../notifications.types";

import {
  defaultNavigate,
  NotificationRow,
  type NotificationNavigate,
} from "./notification-ui";

export type NotificationGrouping = "date" | "category";

/*
 * ==========================================
 * NOTIFICATION LIST
 * ==========================================
 *
 * GET /notifications with the given filters:
 * newest first, cut into Today / Yesterday /
 * This week / Earlier (or by kind), "Show
 * more" for the next page. "Remove" leaves a
 * short undo bar on top. Used by the bell's
 * panel (compact) and the centre.
 */
export function NotificationList({
  filters,
  grouping = "date",
  limit = 20,
  compact = false,
  emptyTitle,
  emptyHint,
  onNavigate = defaultNavigate,
}: {
  filters: NotificationFilters;
  grouping?: NotificationGrouping;
  limit?: number;
  compact?: boolean;
  emptyTitle: string;
  emptyHint?: string;
  onNavigate?: NotificationNavigate;
}) {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const query =
    useNotificationList(filters, limit);

  const act =
    useNotificationAction();

  const [
    removed,
    setRemoved,
  ] =
    useState<AppNotification | null>(null);

  const items =
    useMemo(
      () => (query.data?.pages ?? []).flatMap((page) => page.items),
      [query.data],
    );

  if (query.isPending) {
    return (
      <div
        aria-busy="true"
        className="space-y-2"
      >
        {[0, 1, 2].map((key) => (
          <Skeleton
            key={key}
            className="h-16 w-full rounded-2xl"
          />
        ))}
      </div>
    );
  }

  if (query.isError) {
    return (
      <ErrorState
        title={t("list.error")}
        retryLabel={t("list.retry")}
        onRetry={() => {
          void query.refetch();
        }}
      />
    );
  }

  const undoBar = removed && (
    <div
      role="status"
      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface-muted px-3 py-2"
    >
      <span className="type-body-sm text-fg-secondary">{t("list.removed")}</span>
      <Button
        size="sm"
        variant="ghost"
        isLoading={act.isPending}
        onClick={() => {
          act.mutate(
            { id: removed.id, action: "unarchive" },
            { onSuccess: () => setRemoved(null) },
          );
        }}
      >
        <Undo2
          aria-hidden="true"
          className="size-4 rtl:-scale-x-100"
        />
        {t("list.undo")}
      </Button>
    </div>
  );

  if (items.length === 0) {
    return (
      <div className="space-y-3">
        {undoBar}
        <EmptyState
          icon={
            <BellRing
              aria-hidden="true"
              className="size-6"
            />
          }
          title={emptyTitle}
          description={emptyHint}
        />
      </div>
    );
  }

  const row = (n: AppNotification) => (
    <li key={n.id}>
      <NotificationRow
        notification={n}
        compact={compact}
        onNavigate={onNavigate}
        onArchived={setRemoved}
      />
    </li>
  );

  return (
    <div className="space-y-4">
      {undoBar}

      {grouping === "category"
        ? groupByCategory(items).map((group) => (
            <NotificationGroup
              key={group.category}
              title={t(`categories.${group.category}.label`)}
              count={group.items.length}
            >
              {group.items.map(row)}
            </NotificationGroup>
          ))
        : groupByDay(items).map((group) => (
            <NotificationGroup
              key={group.bucket}
              title={t(`groups.${group.bucket}`)}
              count={group.items.length}
            >
              {group.items.map(row)}
            </NotificationGroup>
          ))}

      {query.hasNextPage && (
        <div className="flex justify-center">
          <Button
            variant="ghost"
            size="sm"
            isLoading={query.isFetchingNextPage}
            loadingText={t("list.loading")}
            onClick={() => {
              void query.fetchNextPage();
            }}
          >
            {t("list.more")}
          </Button>
        </div>
      )}
    </div>
  );
}
