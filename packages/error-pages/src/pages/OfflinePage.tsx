import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * offline — see ERROR_PAGE_CATALOG.
 */
export function OfflinePage(
  props: ErrorPageBaseProps & {
    onRetry?: () => void;
    reference?: string | null;
  },
) {
  return (
    <ErrorPage
      kind="offline"
      {...props}
    />
  );
}
