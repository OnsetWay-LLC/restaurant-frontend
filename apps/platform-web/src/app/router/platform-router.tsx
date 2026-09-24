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
  AccountSecurityPage,
} from "../../pages/AccountSecurityPage";

import {
  AppLauncherPage,
} from "../../pages/AppLauncherPage";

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
 *   /apps, /account/security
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
              <AppLauncherPage />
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
