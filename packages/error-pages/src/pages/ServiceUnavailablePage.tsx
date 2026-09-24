import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * serviceUnavailable — see ERROR_PAGE_CATALOG.
 */
export function ServiceUnavailablePage(
  props: ErrorPageBaseProps & {
    onRetry?: () => void;
    reference?: string | null;
  },
) {
  return (
    <ErrorPage
      kind="serviceUnavailable"
      {...props}
    />
  );
}
