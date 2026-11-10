import {
  Navigate,
  createBrowserRouter,
} from "react-router-dom";

import {
  ForgotPasswordPage,
  LoginPage,
  MfaVerifyPage,
  RedirectIfAuthenticated,
  RequireAuth,
  ResetPasswordPage,
  VerifyEmailPage,
} from "@onsetway/auth";

import {
  NotFoundPage,
  RouteErrorPage,
} from "@onsetway/error-pages";

import {
  AccessProfileGate,
} from "@onsetway/access-control";

import {
  AccountLayout,
} from "../../pages/account/AccountLayout";

import {
  HomeSection,
} from "../../pages/account/sections/HomeSection";

import {
  AttendanceSection,
  AdvancesSection,
  PayslipsSection,
  StatementSection,
  RequestsSection,
  ScheduleSection,
  SecuritySection,
} from "../../pages/account/sections/EmployeeSections";

import {
  NotificationsSection,
} from "../../pages/account/sections/NotificationsSection";

import {
  AppLauncherPage,
} from "../../pages/AppLauncherPage";

import {
  NoAccessPage,
} from "../../pages/NoAccessPage";

import {
  VerifyReportPage,
} from "../../pages/verify/VerifyReportPage";

/*
 * ==========================================
 * PLATFORM ROUTES
 * ==========================================
 *
 * Public:
 *   /forgot-password, /reset-password,
 *   /verify-email (always reachable — an
 *   email link may be opened on a shared,
 *   signed-in device), /reports/verify/:code
 *   (certified report check)
 *
 * Guest only (signed in → /apps):
 *   /login, /mfa
 *
 * Signed in only (else → /login?returnTo=):
 *   /apps, /no-access, /account (Home) and
 *   /account/schedule | attendance | requests
 *   | security (old ?tab= links redirect)
 *   | notifications (every user, N-1)
 *
 * After sign-in (/apps):
 *   0 apps → /no-access («My account» for an
 *   employee), 1 app → open it (an employee
 *   stays to punch), 2+ apps → choose.
 *   /apps?stay=1 (every "Apps" button) never
 *   bounces into the only app.
 */
const PLATFORM_HOME_HREF =
  "/apps";

export const platformRouter =
  createBrowserRouter([
    {
      errorElement: (
        <RouteErrorPage
          homeHref={
            PLATFORM_HOME_HREF
          }
        />
      ),

      children: [
        {
          path:
            "/",

          element: (
            <Navigate
              to="/login"
              replace
            />
          ),
        },

        {
          path:
            "/login",

          element: (
            <RedirectIfAuthenticated>
              <LoginPage />
            </RedirectIfAuthenticated>
          ),
        },

        {
          path:
            "/forgot-password",

          element: (
            <ForgotPasswordPage />
          ),
        },

        {
          path:
            "/reset-password",

          element: (
            <ResetPasswordPage />
          ),
        },

        /*
         * Link from the "verify your email"
         * message a new user receives
         * (Email Verification v1.3 §2).
         */
        {
          path:
            "/verify-email",

          element: (
            <VerifyEmailPage />
          ),
        },

        /*
         * QR / link printed on a certified
         * report (W5 §4.3): anyone may check
         * it, signed in or not.
         */
        {
          path:
            "/reports/verify/:code",

          element: (
            <VerifyReportPage />
          ),
        },

        {
          path:
            "/mfa",

          element: (
            <RedirectIfAuthenticated>
              <MfaVerifyPage />
            </RedirectIfAuthenticated>
          ),
        },

        {
          path:
            "/apps",

          element: (
            <RequireAuth>
              <AccessProfileGate
                homeHref={
                  PLATFORM_HOME_HREF
                }
              >
                <AppLauncherPage />
              </AccessProfileGate>
            </RequireAuth>
          ),
        },

        {
          path:
            "/no-access",

          element: (
            <RequireAuth>
              <AccessProfileGate
                homeHref={
                  PLATFORM_HOME_HREF
                }
              >
                <NoAccessPage />
              </AccessProfileGate>
            </RequireAuth>
          ),
        },

        {
          path:
            "/account",

          element: (
            <RequireAuth>
              <AccessProfileGate
                homeHref={
                  PLATFORM_HOME_HREF
                }
              >
                <AccountLayout />
              </AccessProfileGate>
            </RequireAuth>
          ),

          children: [
            {
              index: true,
              element: <HomeSection />,
            },
            {
              path: "schedule",
              element: <ScheduleSection />,
            },
            {
              path: "attendance",
              element: <AttendanceSection />,
            },
            {
              path: "requests",
              element: <RequestsSection />,
            },
            {
              path: "advances",
              element: <AdvancesSection />,
            },
            {
              path: "payslips",
              element: <PayslipsSection />,
            },
            {
              path: "statement",
              element: <StatementSection />,
            },
            {
              path: "security",
              element: <SecuritySection />,
            },
            {
              path: "notifications",
              element: <NotificationsSection />,
            },
          ],
        },

        {
          path:
            "*",

          element: (
            <NotFoundPage
              homeHref={
                PLATFORM_HOME_HREF
              }
            />
          ),
        },
      ],
    },
  ]);
