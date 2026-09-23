import {
  isRouteErrorResponse,
  useRouteError,
} from "react-router-dom";

import type {
  ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

import {
  ForbiddenPage,
} from "./ForbiddenPage";

import {
  NotFoundPage,
} from "./NotFoundPage";

import {
  ServerErrorPage,
} from "./ServerErrorPage";

import {
  ServiceUnavailablePage,
} from "./ServiceUnavailablePage";

export function RouteErrorPage({
  homePath =
    "/",

  productLabel =
    "Platform",
}: ErrorPageBaseProps) {
  const error =
    useRouteError();

  if (
    isRouteErrorResponse(
      error,
    )
  ) {
    if (
      error.status ===
      403
    ) {
      return (
        <ForbiddenPage
          homePath={
            homePath
          }
          productLabel={
            productLabel
          }
        />
      );
    }

    if (
      error.status ===
      404
    ) {
      return (
        <NotFoundPage
          homePath={
            homePath
          }
          productLabel={
            productLabel
          }
        />
      );
    }

    if (
      error.status ===
      503
    ) {
      return (
        <ServiceUnavailablePage
          productLabel={
            productLabel
          }
        />
      );
    }
  }

  return (
    <ServerErrorPage
      productLabel={
        productLabel
      }
    />
  );
}