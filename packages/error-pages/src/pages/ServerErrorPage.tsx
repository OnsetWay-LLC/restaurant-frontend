import {
  TriangleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorPageLayout,
  errorPrimaryActionClassName,
  type ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

export function ServerErrorPage({
  productLabel =
    "Platform",
}: ErrorPageBaseProps) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  function handleRetry() {
    window.location.reload();
  }

  return (
    <ErrorPageLayout
      statusLabel={
        t(
          "pages.serverError.status",
        )
      }
      title={
        t(
          "pages.serverError.title",
        )
      }
      description={
        t(
          "pages.serverError.description",
        )
      }
      icon={
        TriangleAlert
      }
      productLabel={
        productLabel
      }
      actions={
        <button
          type="button"
          onClick={
            handleRetry
          }
          className={
            errorPrimaryActionClassName
          }
        >
          {t(
            "pages.serverError.action",
          )}
        </button>
      }
    />
  );
}