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
} from "@onsetway/auth";

import {
  NotFoundPage,
  RouteErrorPage,
} from "@onsetway/error-pages";

import {
  AccessProfileGate,
} from "@onsetway/access-control";

import {
  AccountSecurityPage,
} from "../../pages/AccountSecurityPage";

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
 *   /forgot-password, /reset-password
 *   (always reachable — a reset link may be
 *   opened on a shared, signed-in device)
 *
 * Guest only (signed in → /apps):
 *   /login, /mfa
 *
 * Signed in only (else → /login?returnTo=):
 *   /apps, /no-access, /account/security
 *
 * After sign-in (/apps):
 *   0 apps → /no-access, 1 app → open it,
 *   2+ apps → choose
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
            "/account/security",

          element: (
            <RequireAuth>
              <AccountSecurityPage />
            </RequireAuth>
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
