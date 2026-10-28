import {
  useMemo,
  useState,
} from "react";

import {
  Building2,
  Megaphone,
  MapPin,
  Plus,
  Undo2,
  UserCog,
  Users,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useAuthSession,
} from "@onsetway/auth";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  StatusBadge,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  useTenantPermissions,
} from "../../../lib/use-head-office-can";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useRoleNames,
} from "../../security/users/use-role-names";

import {
  useRoleCatalog,
} from "../../security/users/users.queries";

import {
  canWithdraw,
} from "./announcement-logic";

import {
  useAnnouncements,
  useWithdrawAnnouncement,
} from "./announcements.queries";

import type {
  Announcement,
} from "./announcements.types";

import {
  NewAnnouncementSheet,
} from "./NewAnnouncementSheet";

export const ANNOUNCEMENT_CREATE = "ntf.announcement.create";

const PAGE_SIZE = 20;

/*
 * ==========================================
 * ANNOUNCEMENTS — /organization/announcements
 * ==========================================
 *
 * GET / POST / DELETE /notifications/announcements
 * (ntf.announcement.create, contract N-5 §3).
 *
 * The announcements sent (with the whole
 * restaurant: everyone's; otherwise mine),
 * newest first: title and text, who it went
 * to (everyone / which branches / which roles)
 * and how many people, who sent it and when.
 * "Withdraw" takes it out of everyone's bell
 * at once (my own, or any with the whole
 * restaurant). "Show withdrawn" brings back
 * the withdrawn ones, marked.
 */
export function AnnouncementsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/notifications",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const canSend =
    useCan(ANNOUNCEMENT_CREATE);

  const wholeRestaurant =
    useTenantPermissions().has(ANNOUNCEMENT_CREATE);

  const me =
    useAuthSession()?.user.id ?? null;

  const showError =
    useErrorToast();

  const [
    page,
    setPage,
  ] =
    useState(1);

  const [
    includeWithdrawn,
    setIncludeWithdrawn,
  ] =
    useState(false);

  const [
    creating,
    setCreating,
  ] =
    useState(false);

  const [
    withdrawing,
    setWithdrawing,
  ] =
    useState<Announcement | null>(null);

  const query =
    useAnnouncements(page, PAGE_SIZE, includeWithdrawn);

  const withdraw =
    useWithdrawAnnouncement();

  const {
    branches,
  } =
    useBranchContext();

  const roles =
    useRoleCatalog(wholeRestaurant);

  const roleName =
    useRoleNames();

  const branchName =
    useMemo(
      () => new Map(branches.map((branch) => [branch.id, branch.name])),
      [branches],
    );

  const roleLabel =
    useMemo(
      () => new Map((roles.data ?? []).map((role) => [role.id, roleName(role.code) || role.name])),
      [roles.data, roleName],
    );

  const rows =
    query.data?.items ?? [];

  const pageCount =
    page + (query.data?.hasMore ? 1 : 0);

  /*
   * "Khalda, Abdoun" — names we know; the rest
   * as "+2".
   */
  const audienceText = (a: Announcement) => {
    if (a.audience === "all") return t("announcements.audience.all");

    const ids = a.audience === "branches" ? a.branchIds : a.roleIds;
    const names = ids.map((id) => (a.audience === "branches" ? branchName.get(id) : roleLabel.get(id))).filter(Boolean) as string[];
    const unknown = ids.length - names.length;

    if (names.length === 0) {
      return t(`announcements.audience.${a.audience}Count`, { count: ids.length });
    }

    const list = new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(names);

    return unknown > 0 ? t("announcements.audience.andMore", { names: list, count: unknown }) : list;
  };

  const AudienceIcon = (a: Announcement) =>
    a.audience === "all" ? Building2 : a.audience === "branches" ? MapPin : UserCog;

  return (
    <>
      <ListPageTemplate
        title={t("announcements.title")}
        description={t("announcements.description")}
        primaryAction={
          canSend ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("announcements.new")}
            </Button>
          ) : undefined
        }
        filters={
          <label className="flex items-center gap-3">
            <Switch
              checked={includeWithdrawn}
              onCheckedChange={(checked) => {
                setIncludeWithdrawn(checked);
                setPage(1);
              }}
              aria-label={t("announcements.showWithdrawn")}
            />
            <span className="type-body-sm text-fg">{t("announcements.showWithdrawn")}</span>
          </label>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{
          icon: (
            <Megaphone
              aria-hidden="true"
              className="size-6"
            />
          ),
          title: t("announcements.empty.title"),
          description: t("announcements.empty.description"),
          action: canSend ? (
            <Button onClick={() => setCreating(true)}>
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("announcements.new")}
            </Button>
          ) : undefined,
        }}
        pagination={
          page > 1 || query.data?.hasMore
            ? {
                page,
                pageCount,
                onPageChange: setPage,
              }
            : undefined
        }
      >
        <ul className="grid gap-3 p-3">
          {rows.map((a) => {
            const Icon = AudienceIcon(a);

            return (
              <li
                key={a.id}
                className={`space-y-3 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none ${
                  a.withdrawnAt ? "opacity-70" : ""
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex min-w-0 items-start gap-3">
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
                      <Megaphone
                        aria-hidden="true"
                        className="size-5"
                      />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <h3
                        dir="auto"
                        className="text-start font-semibold text-fg"
                      >
                        {a.title}
                      </h3>
                      <p className="type-caption text-fg-secondary">
                        {/* The name and the date isolated, so a Latin name doesn't turn an Arabic line around. */}
                        {t("announcements.sentBy", {
                          name: `⁨${a.createdByName}⁩`,
                          when: `⁨${formatDateTime(a.createdAt, locale)}⁩`,
                        })}
                      </p>
                    </div>
                  </div>
                  {a.withdrawnAt ? (
                    <StatusBadge status="inactive">
                      {t("announcements.withdrawnOn", { when: formatDateTime(a.withdrawnAt, locale) })}
                    </StatusBadge>
                  ) : (
                    <StatusBadge status="active">{t("announcements.active")}</StatusBadge>
                  )}
                </div>

                <p
                  dir="auto"
                  className="line-clamp-4 whitespace-pre-line text-start type-body-sm text-fg"
                >
                  {a.body}
                </p>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-3">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 type-caption text-fg-secondary">
                    <span className="inline-flex items-center gap-1.5">
                      <Icon
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      {audienceText(a)}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Users
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      {t("announcements.recipients", { count: a.recipients })}
                    </span>
                  </div>
                  {canWithdraw(a, me, wholeRestaurant) && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setWithdrawing(a)}
                    >
                      <Undo2
                        aria-hidden="true"
                        className="size-4"
                      />
                      {t("announcements.withdraw")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </ListPageTemplate>

      <NewAnnouncementSheet
        open={creating}
        onOpenChange={setCreating}
        wholeRestaurant={wholeRestaurant}
      />

      {withdrawing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) setWithdrawing(null);
          }}
          title={t("announcements.withdrawTitle", { title: withdrawing.title })}
          description={t("announcements.withdrawDescription", { count: withdrawing.recipients })}
          cancelLabel={t("announcements.cancel")}
          confirmLabel={t("announcements.withdraw")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await withdraw.mutateAsync(withdrawing.id);
            toast.success(t("announcements.withdrawn"));
            setWithdrawing(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
