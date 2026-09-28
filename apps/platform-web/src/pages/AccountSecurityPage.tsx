import {
  useEffect,
} from "react";

import {
  ArrowLeft,
  KeyRound,
  LogOut,
  MonitorSmartphone,
  ShieldCheck,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  ChangePasswordForm,
  signOut,
  useAuthSession,
} from "@onsetway/auth";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
} from "@onsetway/ui";

/*
 * ==========================================
 * ACCOUNT SECURITY
 * ==========================================
 *
 * /account/security (platform-web, behind
 * RequireAuth).
 *
 * Home of account-wide security actions.
 * "Sign out of all devices" lives here, NOT
 * next to the everyday "Sign out" button:
 *
 * Sign out            → this browser only
 *                       (POST /auth/logout)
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
export function AccountSecurityPage() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const session =
    useAuthSession();

  /*
   * Arriving from the reminder banner
   * (#change-password): bring the form into
   * view and focus the first field.
   */
  useEffect(() => {
    if (
      window.location.hash !==
      "#change-password"
    ) {
      return;
    }

    document
      .getElementById(
        "change-password",
      )
      ?.scrollIntoView({
        block: "start",
      });

    document
      .getElementById(
        "current-password",
      )
      ?.focus({
        preventScroll: true,
      });
  }, []);

  return (
    <div
      className="
        min-h-dvh

        bg-app-bg

        text-fg
      "
    >
      <div
        className="
          mx-auto

          flex
          w-full
          max-w-3xl

          flex-col

          px-4
          py-6

          sm:px-6
          sm:py-10
        "
      >
        {/* Top bar */}
        <header
          className="
            flex
            items-center
            justify-between
            gap-4
          "
        >
          <Link
            to="/apps"
            className="
              inline-flex
              min-h-11

              items-center
              gap-2

              rounded-button

              px-2

              type-body-sm
              font-medium

              text-fg-secondary

              transition-colors

              hover:text-fg

              focus-visible:outline-none
              focus-visible:ring-2
              focus-visible:ring-focus-ring
            "
          >
            <ArrowLeft
              aria-hidden="true"
              className="
                size-4

                rtl:rotate-180
              "
            />

            {t(
              "backToApps",
            )}
          </Link>

          <div
            className="
              shrink-0
            "
          >
            <OnsetwayBrand
              size="2.5rem"
            />
          </div>
        </header>

        {/* Title */}
        <div
          className="
            mt-10
          "
        >
          <p
            className="
              type-caption
              font-semibold

              uppercase

              tracking-[0.16em]

              text-brand-primary
            "
          >
            {t(
              "eyebrow",
            )}
          </p>

          <h1
            className="
              mt-2

              type-page-title
              font-semibold

              tracking-tight
            "
          >
            {t(
              "title",
            )}
          </h1>

          <p
            className="
              mt-2

              type-body

              text-fg-secondary
            "
          >
            {t(
              "description",
            )}
          </p>

          {session && (
            <p
              className="
                mt-4

                inline-flex
                items-center
                gap-2

                rounded-chip

                bg-surface-muted

                px-3
                py-1

                type-caption

                text-fg-secondary
              "
            >
              <ShieldCheck
                aria-hidden="true"
                className="
                  size-3.5

                  text-success
                "
              />

              <span
                dir="ltr"
              >
                {t(
                  "signedInAs",
                  {
                    email:
                      session.user.email,
                  },
                )}
              </span>
            </p>
          )}
        </div>

        {/* Change password */}
        <section
          id="change-password"
          aria-labelledby="change-password-title"
          className="
            mt-8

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
          aria-labelledby="sessions-title"
          className="
            mt-8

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
    </div>
  );
}
