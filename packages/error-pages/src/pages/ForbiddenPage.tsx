import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * forbidden — see ERROR_PAGE_CATALOG.
 */
export function ForbiddenPage(
  props: ErrorPageBaseProps & {
    onRetry?: () => void;
    reference?: string | null;
  },
) {
  return (
    <ErrorPage
      kind="forbidden"
      {...props}
    />
  );
}
