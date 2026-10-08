import {
  useEffect,
} from "react";

import {
  KeyRound,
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
 * employee or not.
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
    <div
      className="
        space-y-6
      "
    >
      {/* Change password */}
      <section
        id="change-password"
        aria-labelledby="change-password-title"
        className="
          scroll-mt-6

          rounded-card

          border
          border-border

          bg-surface

          p-5

          sm:p-6
        "
      >
        <div
          className="
            flex
            flex-col
            gap-5

            sm:flex-row
            sm:items-start
          "
        >
          <span
            aria-hidden="true"
            className="
              flex
              size-11
              shrink-0

              items-center
              justify-center

              rounded-full

              bg-brand-soft

              text-brand-primary
            "
          >
            <KeyRound
              className="
                size-5
              "
            />
          </span>

          <div
            className="
              min-w-0
              flex-1
            "
          >
            <h2
              id="change-password-title"
              className="
                type-section-title
                font-semibold
              "
            >
              {t(
                "password.title",
              )}
            </h2>

            <p
              className="
                mt-1.5

                text-pretty

                type-body

                text-fg-secondary
              "
            >
              {t(
                "password.description",
              )}
            </p>

            <div
              className="
                mt-5
                max-w-md
              "
            >
              <ChangePasswordForm />
            </div>
          </div>
        </div>
      </section>

      {/* Sessions */}
      <section
        id="sessions"
        aria-labelledby="sessions-title"
        className="
          rounded-card

          border
          border-border

          bg-surface

          p-5

          sm:p-6
        "
      >
        <div
          className="
            flex
            flex-col
            gap-5

            sm:flex-row
            sm:items-start
          "
        >
          <span
            aria-hidden="true"
            className="
              flex
              size-11
              shrink-0

              items-center
              justify-center

              rounded-full

              bg-brand-soft

              text-brand-primary
            "
          >
            <MonitorSmartphone
              className="
                size-5
              "
            />
          </span>

          <div
            className="
              min-w-0
              flex-1
            "
          >
            <h2
              id="sessions-title"
              className="
                type-section-title
                font-semibold
              "
            >
              {t(
                "sessions.title",
              )}
            </h2>

            <p
              className="
                mt-1.5

                text-pretty

                type-body

                text-fg-secondary
              "
            >
              {t(
                "sessions.description",
              )}
            </p>

            <div
              className="
                mt-5
              "
            >
              <ConfirmDialog
                trigger={
                  <Button
                    variant="destructive"
                    size="lg"
                    className="
                      w-full

                      sm:w-auto
                    "
                  >
                    <LogOut
                      aria-hidden="true"
                      className="
                        size-4

                        rtl:rotate-180
                      "
                    />

                    {t(
                      "sessions.action",
                    )}
                  </Button>
                }
                title={
                  t(
                    "confirm.title",
                  )
                }
                description={
                  t(
                    "confirm.description",
                  )
                }
                cancelLabel={
                  t(
                    "confirm.cancel",
                  )
                }
                confirmLabel={
                  t(
                    "confirm.confirm",
                  )
                }
                confirmLoadingLabel={
                  t(
                    "confirm.confirming",
                  )
                }
                confirmVariant="destructive"
                onConfirm={() =>
                  signOut({
                    everywhere:
                      true,
                  })
                }
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
