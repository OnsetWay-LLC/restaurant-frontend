import {
  FileQuestion,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorPageLayout,
  errorPrimaryActionClassName,
  type ErrorPageBaseProps,
} from "../components/ErrorPageLayout";

export function NotFoundPage({
  homePath =
    "/",

  productLabel =
    "Platform",
}: ErrorPageBaseProps) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (
    <ErrorPageLayout
      statusLabel={
        t(
          "pages.notFound.status",
        )
      }
      title={
        t(
          "pages.notFound.title",
        )
      }
      description={
        t(
          "pages.notFound.description",
        )
      }
      icon={
        FileQuestion
      }
      productLabel={
        productLabel
      }
      actions={
        <Link
          to={
            homePath
          }
          className={
            errorPrimaryActionClassName
          }
        >
          {t(
            "pages.notFound.action",
          )}
        </Link>
      }
    />
  );
}