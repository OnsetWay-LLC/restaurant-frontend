import type {
  ReactNode,
} from "react";

import {
  CloudOff,
  KeyRound,
  Lock,
  PlugZap,
  ServerCrash,
  TriangleAlert,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Collapsible,
  ErrorState,
} from "@onsetway/ui";

import {
  describeLoadError,
  type LoadErrorKind,
} from "./server-errors";

const ICON: Record<LoadErrorKind, ReactNode> = {
  forbidden: <Lock aria-hidden="true" />,
  session: <KeyRound aria-hidden="true" />,
  network: <CloudOff aria-hidden="true" />,
  missing: <PlugZap aria-hidden="true" />,
  known: <TriangleAlert aria-hidden="true" />,
  invalid: <TriangleAlert aria-hidden="true" />,
  server: <ServerCrash aria-hidden="true" />,
  generic: <TriangleAlert aria-hidden="true" />,
};

/*
 * ==========================================
 * A SCREEN THAT COULDN'T LOAD — AND WHY
 * ==========================================
 *
 * Instead of "something went wrong": the
 * reason (no permission and which one,
 * signed out, offline, not on the server
 * yet, or the server's own message), a
 * retry when retrying can help, an optional
 * action that fixes the cause (e.g. "open
 * the settings"), and the server's sentence
 * folded away for support.
 */
export function QueryErrorState({
  error,
  onRetry,
  action,
  className,
}: {
  error: unknown;
  onRetry?: () => void;

  /*
   * Shown under the message, e.g. a link that
   * fixes the cause (see actionFor).
   */
  action?: ReactNode;
  className?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const info =
    describeLoadError(error);

  const title =
    info.kind === "forbidden"
      ? tCommon("composite.forbiddenTitle")
      : info.kind === "generic"
        ? tCommon("composite.errorTitle")
        : t(info.messageKey);

  const description =
    info.kind === "forbidden"
      ? info.permission
        ? tCommon("composite.forbiddenNeeds", { permission: info.permission })
        : tCommon("composite.forbiddenDescription")
      : info.kind === "generic"
        ? tCommon("composite.errorDescription")
        : info.kind === "known"
          ? undefined
          : t(`load.${info.kind}`);

  const canRetry =
    info.kind !== "forbidden" && info.kind !== "missing" && info.kind !== "session";

  return (
    <div className={className ?? "rounded-card border border-border bg-surface py-10"}>
      <ErrorState
        icon={ICON[info.kind]}
        title={title}
        description={description}
        retryLabel={canRetry && onRetry ? tCommon("composite.retry") : undefined}
        onRetry={canRetry ? onRetry : undefined}
      />
      {action && <div className="mt-4 flex justify-center">{action}</div>}
      {info.detail && info.kind !== "known" && (
        <div className="mx-auto mt-4 max-w-md px-4">
          <Collapsible title={<span className="type-caption text-fg-secondary">{t("load.details")}</span>}>
            <p
              dir="auto"
              className="break-words type-caption text-fg-muted"
            >
              {info.detail}
            </p>
          </Collapsible>
        </div>
      )}
    </div>
  );
}
