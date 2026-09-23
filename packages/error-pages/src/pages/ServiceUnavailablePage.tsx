import {
  ServerOff,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorPageLayout,
  errorPrimaryActionClassName,
  type ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

export function ServiceUnavailablePage({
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
          "pages.serviceUnavailable.status",
        )
      }
      title={
        t(
          "pages.serviceUnavailable.title",
        )
      }
      description={
        t(
          "pages.serviceUnavailable.description",
        )
      }
      icon={
        ServerOff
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
            "pages.serviceUnavailable.action",
          )}
        </button>
      }
    />
  );
}