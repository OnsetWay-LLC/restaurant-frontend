import {
  isRouteErrorResponse,
  useRouteError,
} from "react-router-dom";

import {
  ErrorPage,
} from "../components/ErrorPage";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

import type {
  ErrorPageKind,
} from "../error-page-catalog";

import {
  errorPageKindFromError,
  errorReferenceFromError,
} from "../error-page-kind";

/*
 * ==========================================
 * ROUTE ERROR PAGE
 * ==========================================
 *
 * React Router `errorElement`. Turns whatever
 * a route threw into the matching unified
 * error page.
 */
export function RouteErrorPage(
  props: ErrorPageBaseProps,
) {
  const error =
    useRouteError();

  let kind: ErrorPageKind;

  let reference: string | null;

  if (
    isRouteErrorResponse(
      error,
    )
  ) {
    kind =
      error.status === 404
        ? "notFound"
        : error.status === 403
          ? "forbidden"
          : error.status === 503
            ? "serviceUnavailable"
            : "serverError";

    reference =
      `HTTP_${error.status}`;
  } else {
    kind =
      errorPageKindFromError(
        error,
      );

    reference =
      errorReferenceFromError(
        error,
      ) ??
      "UNEXPECTED_ERROR";
  }

  return (
    <ErrorPage
      kind={kind}
      reference={reference}
      {...props}
    />
  );
}
