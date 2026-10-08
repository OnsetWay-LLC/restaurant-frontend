import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  Check,
  Copy,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
} from "@onsetway/ui";

import {
  APP_LAUNCHER_HREF,
  ERROR_PAGE_CATALOG,
  type ErrorPageAction,
  type ErrorPageKind,
} from "../error-page-catalog";

import {
  ErrorPageLayout,
  type ErrorPageBaseProps,
} from "./ErrorPageLayout";

export interface ErrorPageProps
  extends ErrorPageBaseProps {
  kind:
    ErrorPageKind;

  /*
   * Name used by noAppAccess, e.g.
   * "Restaurant". Defaults to productLabel.
   */
  applicationName?:
    string;

  /*
   * "Try again". Defaults to reloading the
   * page.
   */
  onRetry?:
    () => void;

  /*
   * Enables the "Sign out" action
   * (noAppAccess).
   */
  onSignOut?:
    () => void;

  /*
   * Support reference, e.g. a Backend error
   * code. Shown for server-side errors.
   */
  reference?:
    string
    | null;

  /*
   * More links after the catalog's actions
   * (e.g. «My account» on "no access").
   */
  extraActions?:
    ReactNode;
}

/*
 * ==========================================
 * ERROR PAGE
 * ==========================================
 *
 * The ONLY component that renders a
 * full-page error. Pick a `kind`; the
 * catalog decides numeral, icon, text and
 * actions.
 *
 * Links are plain <a href> with absolute
 * paths, so the page works with or without
 * React Router and never doubles a router
 * basename (/apps/restaurant/apps/...).
 */
export function ErrorPage({
  kind,

  homeHref =
    APP_LAUNCHER_HREF,

  productLabel =
    "Platform",

  applicationName,

  onRetry,

  onSignOut,

  reference =
    null,

  extraActions,
}: ErrorPageProps) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  const definition =
    ERROR_PAGE_CATALOG[
      kind
    ];

  function retry() {
    if (onRetry) {
      onRetry();

      return;
    }

    window.location.reload();
  }

  /*
   * Offline: try again by itself as soon as
   * the browser reports a connection.
   */
  useEffect(
    () => {
      if (
        kind !==
        "offline"
      ) {
        return;
      }

      window.addEventListener(
        "online",
        retry,
      );

      return () => {
        window.removeEventListener(
          "online",
          retry,
        );
      };
    },
  );

  function renderAction(
    action:
      ErrorPageAction,

    variant:
      | "primary"
      | "secondary",
  ) {
    const className =
      buttonVariants({
        variant,
        size: "lg",
      }) +
      " w-full sm:w-auto sm:min-w-40";

    const label =
      t(
        `pages.actions.${action}`,
      );

    switch (
      action
    ) {
      case "goHome":
        return (
          <a
            key={action}
            href={homeHref}
            className={className}
          >
            {label}
          </a>
        );

      case "switchApp":
      case "goToApps":
        return (
          <a
            key={action}
            href={APP_LAUNCHER_HREF}
            className={className}
          >
            {label}
          </a>
        );

      case "goBack":
        return (
          <button
            key={action}
            type="button"
            className={className}
            onClick={() => {
              /*
               * A fresh tab has nothing to go
               * back to.
               */
              if (
                window.history.length >
                1
              ) {
                window.history.back();
              } else {
                window.location.assign(
                  homeHref,
                );
              }
            }}
          >
            {label}
          </button>
        );

      case "tryAgain":
        return (
          <button
            key={action}
            type="button"
            className={className}
            onClick={retry}
          >
            {label}
          </button>
        );

      case "signOut":
        if (!onSignOut) {
          return null;
        }

        return (
          <button
            key={action}
            type="button"
            className={className}
            onClick={onSignOut}
          >
            {label}
          </button>
        );
    }
  }

  return (
    <ErrorPageLayout
      code={
        definition.code
      }
      icon={
        definition.icon
      }
      badge={
        t(
          `pages.${kind}.badge`,
        )
      }
      title={
        t(
          `pages.${kind}.title`,
        )
      }
      description={
        t(
          `pages.${kind}.description`,
          {
            application:
              applicationName ??
              productLabel,
          },
        )
      }
      actions={
        <>
          {definition.secondaryAction &&
            renderAction(
              definition.secondaryAction,
              "secondary",
            )}

          {renderAction(
            definition.primaryAction,
            "primary",
          )}

          {extraActions}
        </>
      }
      details={
        definition.showReference ? (
          <ErrorReference
            reference={
              reference ??
              definition.code
            }
          />
        ) : undefined
      }
      helpLine={
        t(
          "pages.helpLine",
        )
      }
    />
  );
}

/*
 * ==========================================
 * SUPPORT REFERENCE
 * ==========================================
 *
 * "Reference: SERVER_ERROR · 2026-09-24
 * 10:42:13 UTC" + copy button, so the user
 * can hand support something precise.
 */
function ErrorReference({
  reference,
}: {
  reference:
    string
    | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  /*
   * Fixed when the error was shown.
   */
  const [
    occurredAt,
  ] =
    useState(
      () =>
        new Date()
          .toISOString()
          .replace(
            "T",
            " ",
          )
          .slice(
            0,
            19,
          ) +
        " UTC",
    );

  const [
    copied,
    setCopied,
  ] =
    useState(false);

  const value =
    [
      reference,
      occurredAt,
    ]
      .filter(Boolean)
      .join(" · ");

  async function copy() {
    try {
      await navigator.clipboard.writeText(
        value,
      );

      setCopied(true);

      window.setTimeout(
        () => {
          setCopied(false);
        },
        2000,
      );
    } catch {
      /*
       * Clipboard blocked: the text stays
       * visible and selectable.
       */
    }
  }

  return (
    <div
      className="
        mx-auto

        flex
        max-w-md

        items-center
        justify-between
        gap-3

        rounded-input

        border
        border-border

        bg-surface-muted

        px-3
        py-2

        text-start
      "
    >
      <p
        className="
          min-w-0

          type-caption

          text-fg-secondary
        "
      >
        <span
          className="
            font-semibold

            text-fg
          "
        >
          {t(
            "pages.reference.label",
          )}
          :
        </span>{" "}

        <span
          dir="ltr"
          className="
            break-all

            font-mono

            select-all
          "
        >
          {value}
        </span>
      </p>

      <button
        type="button"
        onClick={() => {
          void copy();
        }}
        aria-label={
          copied
            ? t(
                "pages.reference.copied",
              )
            : t(
                "pages.reference.copy",
              )
        }
        title={
          copied
            ? t(
                "pages.reference.copied",
              )
            : t(
                "pages.reference.copy",
              )
        }
        className={
          buttonVariants({
            variant: "ghost",
            size: "icon",
          }) +
          " size-9 shrink-0"
        }
      >
        {copied ? (
          <Check
            aria-hidden="true"
            className="
              size-4

              text-success
            "
          />
        ) : (
          <Copy
            aria-hidden="true"
            className="
              size-4
            "
          />
        )}
      </button>

      <span
        role="status"
        aria-live="polite"
        className="
          sr-only
        "
      >
        {copied
          ? t(
              "pages.reference.copied",
            )
          : ""}
      </span>
    </div>
  );
}
