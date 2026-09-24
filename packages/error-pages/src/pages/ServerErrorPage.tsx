import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * serverError — see ERROR_PAGE_CATALOG.
 */
export function ServerErrorPage(
  props: ErrorPageBaseProps & {
    onRetry?: () => void;
    reference?: string | null;
  },
) {
  return (
    <ErrorPage
      kind="serverError"
      {...props}
    />
  );
}
