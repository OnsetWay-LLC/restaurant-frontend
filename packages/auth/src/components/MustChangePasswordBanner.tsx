import {
  useState,
} from "react";

import {
  KeyRound,
  X,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  IconButton,
  InfoBanner,
  buttonVariants,
} from "@onsetway/ui";

import {
  useAuthSession,
} from "../session";

/*
 * «My account» (Security tab) lives in
 * platform-web:
 * a normal link (full navigation) works from
 * every staff app.
 */
export const CHANGE_PASSWORD_HREF =
  "/account?tab=security#change-password";

const DISMISS_KEY_PREFIX =
  "onsetway:must-change-password-dismissed:";

function readDismissed(
  userId: string,
): boolean {
  try {
    return (
      window.sessionStorage.getItem(
        DISMISS_KEY_PREFIX + userId,
      ) === "1"
    );
  } catch {
    return false;
  }
}

function writeDismissed(
  userId: string,
): void {
  try {
    window.sessionStorage.setItem(
      DISMISS_KEY_PREFIX + userId,
      "1",
    );
  } catch {
    /* storage blocked: hide for this view only */
  }
}

export interface MustChangePasswordBannerProps {
  className?: string;
}

/*
 * ==========================================
 * "CHANGE YOUR INITIAL PASSWORD" REMINDER
 * ==========================================
 *
 * App Access Contract v1.2 §4:
 * must_change_password is a suggestion, it
 * never blocks the user. Shown while it is
 * true; "Later" hides it for this browser
 * session. Disappears after a successful
 * change (the session is updated).
 */
export function MustChangePasswordBanner({
  className,
}: MustChangePasswordBannerProps) {
  const {
    t,
  } =
    useTranslation(
      "common",
    );

  const session =
    useAuthSession();

  const userId =
    session?.user.id ?? "";

  const [
    dismissedFor,
    setDismissedFor,
  ] =
    useState<string | null>(
      null,
    );

  if (
    !session?.user.mustChangePassword ||
    dismissedFor === userId ||
    readDismissed(userId)
  ) {
    return null;
  }

  return (
    <InfoBanner
      tone="warning"
      icon={<KeyRound />}
      className={className}
      title={t("mustChangePassword.title")}
      description={t("mustChangePassword.description")}
      action={
        <div className="flex items-center gap-1">
          <a
            href={CHANGE_PASSWORD_HREF}
            className={buttonVariants({
              variant: "outline",
              size: "sm",
            })}
          >
            {t("mustChangePassword.action")}
          </a>

          <IconButton
            size="sm"
            variant="ghost"
            aria-label={t("mustChangePassword.dismiss")}
            icon={<X aria-hidden="true" />}
            onClick={() => {
              writeDismissed(userId);
              setDismissedFor(userId);
            }}
          />
        </div>
      }
    />
  );
}
