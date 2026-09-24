import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

/*
 * notFound — see ERROR_PAGE_CATALOG.
 */
export function NotFoundPage(
  props: ErrorPageBaseProps & {
    onRetry?: () => void;
    reference?: string | null;
  },
) {
  return (
    <ErrorPage
      kind="notFound"
      {...props}
    />
  );
}
