import type {
  ReactNode,
} from "react";

import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * noApplications — signed in, but the account
 * has no application at all (0 apps in
 * accessProfile.applications).
 */
export function NoApplicationsPage(
  props: ErrorPageBaseProps & {
    onRetry?: () => void;
    onSignOut?: () => void;
    extraActions?: ReactNode;
  },
) {
  return (
    <ErrorPage
      kind="noApplications"
      {...props}
    />
  );
}
