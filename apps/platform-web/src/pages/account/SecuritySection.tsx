import {
  useEffect,
} from "react";

import {
  LockKeyhole,
  LogOut,
  MonitorSmartphone,
} from "lucide-react";

import {
  ChangePasswordForm,
  signOut,
} from "@onsetway/auth";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
} from "@onsetway/ui";

/*
 * ==========================================
 * SECURITY («My account» section)
 * ==========================================
 *
 * /account/security — for everyone, an
 * employee or not. Full width: each card is
 * the action and, on the end side, a calm
 * panel saying what it is.
 *
 * Sign out            → this browser only
 *                       (header button,
 *                       POST /auth/logout)
 * Sign out of all     → every device/browser
 * devices               (POST /auth/logout-all)
 *
 * Change password  → POST /security/users/
 *                    :myId/change-password
 *                    (App Access Contract
 *                    v1.2 §4). #change-password
 *                    is the target of the
 *                    "change your initial
 *                    password" reminder.
 */
export function SecurityContent() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  /*
   * Arriving from the reminder banner
   * (#change-password): bring the form into
   * view and focus the first field.
   */
  useEffect(() => {
    const target =
      window.location.hash.slice(1);

    if (
      target !== "change-password" &&
      target !== "sessions"
    ) {
      return;
    }

    document
      .getElementById(target)
      ?.scrollIntoView({
        block: "start",
      });

    if (target === "change-password") {
      document
        .getElementById(
          "current-password",
        )
        ?.focus({
          preventScroll: true,
        });
    }
  }, []);

  return (
    <div className="space-y-5">
      {/* Change password: the form, and a calm panel on the end side */}
      <section
        id="change-password"
        aria-labelledby="change-password-title"
        className="scroll-mt-32 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none"
      >
        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_19rem]">
          <div className="relative isolate flex items-center gap-4 overflow-hidden rounded-2xl bg-linear-to-b from-brand-soft to-brand-soft/40 p-5 ring-1 ring-brand-primary/10 lg:order-last lg:flex-col lg:justify-center lg:gap-5 lg:p-8 lg:text-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -end-12 -top-12 -z-10 size-40 rounded-full bg-brand-primary/6"
            />
            <span
              aria-hidden="true"
              className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-brand-primary/12 text-brand-primary ring-8 ring-brand-primary/5 lg:size-24"
            >
              <LockKeyhole className="size-7 lg:size-11" />
            </span>
            <div className="min-w-0 space-y-1.5">
              <h2
                id="change-password-title"
                className="type-section-title font-bold text-fg"
              >
                {t("password.title")}
              </h2>
              <p className="text-pretty type-body-sm text-fg-secondary">
                {t("password.description")}
              </p>
            </div>
          </div>

          <div className="min-w-0 lg:py-2">
            <ChangePasswordForm />
          </div>
        </div>
      </section>

      {/* Sign out of all devices */}
      <section
        id="sessions"
        aria-labelledby="sessions-title"
        className="scroll-mt-32 rounded-[1.25rem] border border-border bg-surface p-4 shadow-xs sm:p-5 dark:shadow-none"
      >
        <div className="grid items-center gap-5 lg:grid-cols-2">
          <div className="flex items-center gap-4 rounded-2xl bg-danger/6 p-5 ring-1 ring-danger/12 lg:order-last lg:p-6">
            <span
              aria-hidden="true"
              className="inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-danger/12 text-danger ring-8 ring-danger/5 lg:size-20"
            >
              <MonitorSmartphone className="size-7 lg:size-9" />
            </span>
            <div className="min-w-0 space-y-1">
              <h2
                id="sessions-title"
                className="type-section-title font-bold text-fg"
              >
                {t("sessions.title")}
              </h2>
              <p className="text-pretty type-body-sm text-fg-secondary">
                {t("sessions.short")}
              </p>
            </div>
          </div>

          <div className="space-y-4 lg:px-2">
            <p className="text-pretty type-body text-fg-secondary">
              {t("sessions.when")}
            </p>
            <ConfirmDialog
              trigger={
                <Button
                  variant="destructive-outline"
                  size="lg"
                  className="w-full sm:w-auto"
                >
                  <LogOut
                    aria-hidden="true"
                    className="size-4 rtl:rotate-180"
                  />
                  {t("sessions.action")}
                </Button>
              }
              title={t("confirm.title")}
              description={t("confirm.description")}
              cancelLabel={t("confirm.cancel")}
              confirmLabel={t("confirm.confirm")}
              confirmLoadingLabel={t("confirm.confirming")}
              confirmVariant="destructive"
              onConfirm={() =>
                signOut({
                  everywhere: true,
                })
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
}
