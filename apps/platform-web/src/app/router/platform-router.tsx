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
  AccountPage,
} from "../../pages/account/AccountPage";

import {
  LegacySecurityRedirect,
} from "../../pages/account/LegacySecurityRedirect";

import {
  AppLauncherPage,
} from "../../pages/AppLauncherPage";

import {
  NoAccessPage,
} from "../../pages/NoAccessPage";

/*
 * ==========================================
 * PLATFORM ROUTES
 * ==========================================
 *
 * Public:
 *   /forgot-password, /reset-password,
 *   /verify-email (always reachable — an
 *   email link may be opened on a shared,
 *   signed-in device)
 *
 * Guest only (signed in → /apps):
 *   /login, /mfa
 *
 * Signed in only (else → /login?returnTo=):
 *   /apps, /no-access, /account
 *   (/account/security → /account?tab=security)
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
                <AccountPage />
              </AccessProfileGate>
            </RequireAuth>
          ),
        },

        {
          path:
            "/account/security",

          element: (
            <LegacySecurityRedirect />
          ),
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
