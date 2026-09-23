import {
  ShieldX,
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

export function ForbiddenPage({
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
          "pages.forbidden.status",
        )
      }
      title={
        t(
          "pages.forbidden.title",
        )
      }
      description={
        t(
          "pages.forbidden.description",
        )
      }
      icon={
        ShieldX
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
            "pages.forbidden.action",
          )}
        </Link>
      }
    />
  );
}