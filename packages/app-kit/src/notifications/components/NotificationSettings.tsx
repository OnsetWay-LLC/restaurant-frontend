import {
  useEffect,
  useState,
} from "react";

import {
  BellOff,
  Lock,
  MoonStar,
  Settings2,
} from "lucide-react";

import {
  useQueryClient,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ErrorState,
  Input,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "../../use-error-toast";

import {
  CATEGORY_LOOK,
  NOTIFICATION_CATALOG,
  typeKey,
} from "../notification-catalog";

import {
  notificationKeys,
  useMuteNotificationType,
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from "../notifications.queries";

import type {
  CategoryPreference,
  NotificationCategory,
  NotificationPreferences,
} from "../notifications.types";

import {
  NOTIFICATION_ICONS,
} from "./notification-ui";

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

/*
 * Every type of a category is mandatory
 * (security): its switch can't go off.
 */
function fullyLocked(entry: CategoryPreference): boolean {
  const types = Object.entries(NOTIFICATION_CATALOG)
    .filter(([, value]) => value.category === entry.category)
    .map(([type]) => type);

  return entry.category === "security" || (types.length > 0 && types.every((type) => entry.locked.includes(type)));
}

/*
 * ==========================================
 * NOTIFICATION SETTINGS
 * ==========================================
 *
 * GET / PUT /notifications/preferences:
 * - one switch per kind (in the app); a
 *   change saves at once
 * - must-have ones say so and can't be turned
 *   off (`locked`): the payslip, security…
 * - the types I stopped from a ⋯ menu, each
 *   with "Turn back on"
 * - quiet hours (pop-ups only; nothing is lost)
 * Email / push stay hidden until available.
 */
export function NotificationSettings() {
  const {
    t,
  } =
    useTranslation(
      "notifications",
    );

  const client =
    useQueryClient();

  const showError =
    useErrorToast();

  const query =
    useNotificationPreferences();

  const save =
    useSaveNotificationPreferences();

  const mute =
    useMuteNotificationType();

  const prefs =
    query.data;

  const [
    quiet,
    setQuiet,
  ] =
    useState({ enabled: false, from: "22:00", to: "07:00" });

  useEffect(() => {
    if (prefs) {
      setQuiet({
        enabled: prefs.quietHours.enabled,
        from: prefs.quietHours.from ?? "22:00",
        to: prefs.quietHours.to ?? "07:00",
      });
    }
  }, [prefs]);

  /*
   * Show the switch moved right away; put it
   * back if the server says no.
   */
  const toggle = async (category: NotificationCategory, inApp: boolean) => {
    const before = client.getQueryData<NotificationPreferences>(notificationKeys.preferences);

    if (before) {
      client.setQueryData<NotificationPreferences>(notificationKeys.preferences, {
        ...before,
        categories: before.categories.map((entry) => (entry.category === category ? { ...entry, inApp } : entry)),
      });
    }

    try {
      await save.mutateAsync({ categories: [{ category, in_app: inApp }] });
    } catch (error) {
      if (before) client.setQueryData(notificationKeys.preferences, before);
      showError(error);
    }
  };

  const typeTitle = (type: string) =>
    i18n.exists(`${typeKey(type)}.title`, { ns: "notifications" }) ? t(`${typeKey(type)}.title`) : type;

  const quietValid =
    !quiet.enabled || (TIME.test(quiet.from) && TIME.test(quiet.to) && quiet.from !== quiet.to);

  const quietChanged =
    Boolean(prefs) &&
    (quiet.enabled !== prefs?.quietHours.enabled ||
      (quiet.enabled && (quiet.from !== prefs?.quietHours.from || quiet.to !== prefs?.quietHours.to)));

  return (
    <section
      id="settings"
      aria-labelledby="notification-settings"
      className="scroll-mt-24 space-y-4 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs dark:shadow-none"
    >
      <div className="flex items-start gap-2.5">
        <span
          aria-hidden="true"
          className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-4"
        >
          <Settings2 />
        </span>
        <div>
          <h2
            id="notification-settings"
            className="type-body font-bold text-fg"
          >
            {t("settings.title")}
          </h2>
          <p className="type-caption text-fg-secondary">{t("settings.description")}</p>
        </div>
      </div>

      {query.isPending ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((key) => (
            <Skeleton
              key={key}
              className="h-11 w-full rounded-xl"
            />
          ))}
        </div>
      ) : query.isError || !prefs ? (
        <ErrorState
          title={t("settings.error")}
          retryLabel={t("list.retry")}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <>
          <ul className="divide-y divide-border">
            {prefs.categories.map((entry) => {
              const locked = fullyLocked(entry);
              const look = CATEGORY_LOOK[entry.category];
              const mustHave = entry.locked;
              const id = `notify-${entry.category}`;

              return (
                <li
                  key={entry.category}
                  className="space-y-1 py-2.5"
                >
                  <div className="flex items-center gap-3">
                    <span
                      aria-hidden="true"
                      className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-muted text-fg-secondary [&>svg]:size-4"
                    >
                      {NOTIFICATION_ICONS[look.icon]}
                    </span>
                    <label
                      htmlFor={id}
                      className="min-w-0 flex-1"
                    >
                      <span className="block type-body-sm font-semibold text-fg">{t(`categories.${entry.category}.label`)}</span>
                      <span className="block type-caption text-fg-secondary">{t(`categories.${entry.category}.description`)}</span>
                    </label>
                    {locked ? (
                      <span
                        className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2 py-0.5 type-caption font-medium text-fg-secondary"
                        title={t("settings.alwaysOnHint")}
                      >
                        <Lock
                          aria-hidden="true"
                          className="size-3"
                        />
                        {t("settings.alwaysOn")}
                      </span>
                    ) : (
                      <Switch
                        id={id}
                        checked={entry.inApp}
                        onCheckedChange={(checked) => {
                          void toggle(entry.category, checked);
                        }}
                        aria-label={t(`categories.${entry.category}.label`)}
                      />
                    )}
                  </div>
                  {!locked && mustHave.length > 0 && (
                    <p className="flex items-start gap-1 ps-11 type-caption text-fg-muted">
                      <Lock
                        aria-hidden="true"
                        className="mt-0.5 size-3 shrink-0"
                      />
                      {t("settings.mustHave", { list: new Intl.ListFormat(i18n.resolvedLanguage, { type: "conjunction" }).format(mustHave.map(typeTitle)) })}
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 border-t border-border pt-3">
            <h3 className="flex items-center gap-1.5 type-body-sm font-semibold text-fg">
              <BellOff
                aria-hidden="true"
                className="size-4 text-fg-secondary"
              />
              {t("settings.muted.title")}
            </h3>
            {prefs.mutedTypes.length === 0 ? (
              <p className="type-caption text-fg-muted">{t("settings.muted.empty")}</p>
            ) : (
              <ul className="space-y-1.5">
                {prefs.mutedTypes.map((type) => (
                  <li
                    key={type}
                    className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted px-3 py-2"
                  >
                    <span className="min-w-0 truncate type-caption font-medium text-fg">{typeTitle(type)}</span>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={mute.isPending}
                      onClick={async () => {
                        try {
                          await mute.mutateAsync({ type, muted: false });
                          toast.success(t("settings.muted.restored"));
                        } catch (error) {
                          showError(error);
                        }
                      }}
                    >
                      {t("settings.muted.turnOn")}
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="space-y-2 border-t border-border pt-3">
            <label className="flex items-center justify-between gap-3">
              <span className="flex items-start gap-1.5">
                <MoonStar
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-fg-secondary"
                />
                <span>
                  <span className="block type-body-sm font-semibold text-fg">{t("settings.quiet.title")}</span>
                  <span className="block type-caption text-fg-secondary">{t("settings.quiet.hint")}</span>
                </span>
              </span>
              <Switch
                checked={quiet.enabled}
                onCheckedChange={(checked) => setQuiet((current) => ({ ...current, enabled: checked }))}
                aria-label={t("settings.quiet.title")}
              />
            </label>
            {quiet.enabled && (
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="type-caption text-fg-secondary">{t("settings.quiet.from")}</span>
                  <Input
                    type="time"
                    dir="ltr"
                    value={quiet.from}
                    isInvalid={!TIME.test(quiet.from)}
                    onChange={(event) => setQuiet((current) => ({ ...current, from: event.target.value }))}
                  />
                </label>
                <label className="space-y-1">
                  <span className="type-caption text-fg-secondary">{t("settings.quiet.to")}</span>
                  <Input
                    type="time"
                    dir="ltr"
                    value={quiet.to}
                    isInvalid={!TIME.test(quiet.to)}
                    onChange={(event) => setQuiet((current) => ({ ...current, to: event.target.value }))}
                  />
                </label>
              </div>
            )}
            {quiet.enabled && !quietValid && <p className="type-caption text-danger">{t("settings.quiet.invalid")}</p>}
            {quietChanged && (
              <Button
                size="sm"
                className="w-full"
                disabled={!quietValid}
                isLoading={save.isPending}
                onClick={async () => {
                  try {
                    await save.mutateAsync({
                      quiet_hours: quiet.enabled ? { enabled: true, from: quiet.from, to: quiet.to } : { enabled: false },
                    });
                    toast.success(t("settings.quiet.saved"));
                  } catch (error) {
                    showError(error);
                  }
                }}
              >
                {t("settings.quiet.save")}
              </Button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
