import {
  WifiOff,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorPageLayout,
  errorPrimaryActionClassName,
  type ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

export function OfflinePage({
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
          "pages.offline.status",
        )
      }
      title={
        t(
          "pages.offline.title",
        )
      }
      description={
        t(
          "pages.offline.description",
        )
      }
      icon={
        WifiOff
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
            "pages.offline.action",
          )}
        </button>
      }
    />
  );
}