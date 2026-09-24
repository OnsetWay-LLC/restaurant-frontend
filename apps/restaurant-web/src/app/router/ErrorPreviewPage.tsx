import {
  useParams,
} from "react-router-dom";

import {
  ERROR_PAGE_KINDS,
  ErrorPage,
  NotFoundPage,
  type ErrorPageKind,
} from "@onsetway/error-pages";

import {
  ERROR_PAGE_HOME_HREF,
  ERROR_PAGE_PRODUCT_LABEL,
} from "./error-page-config";

/*
 * ==========================================
 * DEV-ONLY ERROR PREVIEW
 * ==========================================
 *
 * /__preview/errors/<kind>
 * e.g. /__preview/errors/notFound
 *
 * Not registered in production builds.
 */
export function ErrorPreviewPage() {
  const {
    kind,
  } =
    useParams();

  if (
    !ERROR_PAGE_KINDS.includes(
      kind as ErrorPageKind,
    )
  ) {
    return (
      <NotFoundPage
        homeHref={
          ERROR_PAGE_HOME_HREF
        }
        productLabel={
          ERROR_PAGE_PRODUCT_LABEL
        }
      />
    );
  }

  return (
    <ErrorPage
      kind={
        kind as ErrorPageKind
      }
      homeHref={
        ERROR_PAGE_HOME_HREF
      }
      productLabel={
        ERROR_PAGE_PRODUCT_LABEL
      }
      reference="PREVIEW"
      onSignOut={() => {
        /*
         * Preview only.
         */
      }}
    />
  );
}
