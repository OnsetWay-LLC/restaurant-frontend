import {
  Ban,
  KeyRound,
  LockKeyhole,
  MailWarning,
  Send,
} from "lucide-react";

import {
  Can,
} from "@onsetway/access-control";

import {
  formatDate,
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  useSendVerificationEmail,
} from "../users.queries";

import {
  isLockedNow,
} from "../user-status";

import type {
  UserDetail,
} from "../users.types";

/*
 * ==========================================
 * ACCOUNT WARNINGS (profile)
 * ==========================================
 *
 * Shown only when true:
 * - locked out right now (locked_until)
 * - must change password
 * - deactivated (date, + reason if the
 *   server has one)
 * - email not verified yet (v1.3): can't
 *   sign in until they open the link →
 *   "Resend link" (sec.user.update)
 */
export function UserWarnings({
  user,
}: {
  user: UserDetail;
}) {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/users",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const locked =
    isLockedNow(user);

  const deactivated =
    user.status !== "active" &&
    user.deactivatedAt;

  const unverified =
    !user.emailVerified &&
    user.status !== "terminated";

  if (
    !locked &&
    !user.mustChangePassword &&
    !deactivated &&
    !unverified
  ) {
    return null;
  }

  return (
    <div className="grid gap-2">
      {unverified && (
        <InfoBanner
          tone="warning"
          icon={<MailWarning />}
          title={t(
            "profile.warnings.emailUnverified.title",
          )}
          description={t(
            "profile.warnings.emailUnverified.description",
            {
              email:
                user.email ?? "",
            },
          )}
          action={
            <Can permission="sec.user.update">
              <ResendVerificationButton
                userId={user.id}
              />
            </Can>
          }
        />
      )}

      {locked && user.lockedUntil && (
        <InfoBanner
          tone="danger"
          icon={<LockKeyhole />}
          title={t(
            "profile.warnings.locked.title",
            {
              time: formatDateTime(
                user.lockedUntil,
                locale,
                {
                  hour: "2-digit",
                  minute: "2-digit",
                },
              ),
            },
          )}
          description={t(
            "profile.warnings.locked.description",
          )}
        />
      )}

      {deactivated && user.deactivatedAt && (
        <InfoBanner
          tone="neutral"
          icon={<Ban />}
          title={t(
            "profile.warnings.deactivated.title",
            {
              date: formatDate(
                user.deactivatedAt,
                locale,
              ),
            },
          )}
          description={
            user.deactivatedReason
              ? t(
                  "profile.warnings.deactivated.description",
                  {
                    reason:
                      user.deactivatedReason,
                  },
                )
              : undefined
          }
        />
      )}

      {user.mustChangePassword && (
        <InfoBanner
          tone="warning"
          icon={<KeyRound />}
          title={t(
            "profile.warnings.mustChangePassword.title",
          )}
        />
      )}
    </div>
  );
}

/*
 * POST /security/users/:id/send-verification-email
 * (v1.3 §3). The old link stops working.
 */
function ResendVerificationButton({
  userId,
}: {
  userId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const resend =
    useSendVerificationEmail(
      userId,
    );

  async function handleResend() {
    try {
      const {
        sentTo,
      } =
        await resend.mutateAsync();

      toast.success(
        t(
          "verification.resent",
          {
            email: sentTo,
          },
        ),
        {
          description: t(
            "verification.oldLinkInvalid",
          ),
        },
      );
    } catch (error) {
      const mapped =
        mapServerError(
          error,
        );

      const messageKey =
        mapped.alert?.messageKey ??
        "server.GENERIC";

      if (
        messageKey ===
        "server.EMAIL_ALREADY_VERIFIED"
      ) {
        toast.info(
          tErrors(messageKey),
        );

        return;
      }

      toast.error(
        tErrors(
          messageKey,
          mapped.alert?.values,
        ),
      );
    }
  }

  return (
    <Button
      size="sm"
      variant="outline"
      isLoading={resend.isPending}
      loadingText={t(
        "verification.sending",
      )}
      onClick={() => {
        void handleResend();
      }}
    >
      <Send
        aria-hidden="true"
        className="size-3.5 rtl:-scale-x-100"
      />
      {t(
        "verification.resend",
      )}
    </Button>
  );
}
