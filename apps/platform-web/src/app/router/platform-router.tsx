import {
  Navigate,
  createBrowserRouter,
} from "react-router-dom";

import {
  ForgotPasswordPage,
  LoginPage,
  MfaVerifyPage,
  ResetPasswordPage,
} from "@onsetway/auth";

import {
  AppLauncherPage,
} from "../../pages/AppLauncherPage";

export const platformRouter =
  createBrowserRouter([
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
        <LoginPage />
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
        <MfaVerifyPage />
      ),
    },

    {
      path:
        "/apps",

      element: (
        <AppLauncherPage />
      ),
    },
  ]);