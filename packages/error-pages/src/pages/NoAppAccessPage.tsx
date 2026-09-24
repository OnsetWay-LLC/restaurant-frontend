import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * noAppAccess — the user is signed in but
 * their account does not include this
 * application (accessProfile.applications).
 */
export function NoAppAccessPage(
  props: ErrorPageBaseProps & {
    applicationName?: string;
    onSignOut?: () => void;
  },
) {
  return (
    <ErrorPage
      kind="noAppAccess"
      {...props}
    />
  );
}
