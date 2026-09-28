import {
  formatDateTime,
  formatRelativeTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  DescriptionItem,
  DescriptionList,
} from "@onsetway/ui";

import {
  EmailVerificationBadge,
} from "./EmailVerificationBadge";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import type {
  UserDetail,
} from "../users.types";

/*
 * ==========================================
 * GENERAL INFORMATION TAB
 * ==========================================
 *
 * Contact + account facts. Branch shown by
 * name (never a raw ID); empty values "—".
 */
export function UserGeneralTab({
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

  const {
    branches,
  } =
    useBranchContext();

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const branch =
    user.defaultBranchId
      ? branches.find(
          (item) =>
            item.id ===
            user.defaultBranchId,
        )
      : undefined;

  const copy = {
    copyLabel:
      t("profile.general.copy"),
    copiedLabel:
      t("profile.general.copied"),
  };

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <DescriptionList
        title={t("profile.general.contact")}
        columns={1}
      >
        <DescriptionItem
          label={t("profile.general.email")}
          value={
            user.email ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                <span className="break-all">
                  {user.email}
                </span>
                <EmailVerificationBadge
                  verified={user.emailVerified}
                  verifiedAt={user.emailVerifiedAt}
                />
              </span>
            ) : null
          }
          dir="ltr"
          copyValue={
            user.email ??
            undefined
          }
          {...copy}
        />

        <DescriptionItem
          label={t("profile.general.phone")}
          value={user.phone}
          dir="ltr"
          copyValue={
            user.phone ??
            undefined
          }
          {...copy}
        />

        <DescriptionItem
          label={t(
            "profile.general.defaultBranch",
          )}
          value={
            user.defaultBranchId
              ? branch
                ? `${branch.name} · ${branch.code}`
                : t(
                    "profile.general.unknownBranch",
                  )
              : null
          }
        />
      </DescriptionList>

      <DescriptionList
        title={t("profile.general.account")}
        columns={1}
      >
        <DescriptionItem
          label={t(
            "profile.general.username",
          )}
          value={`@${user.username}`}
          dir="ltr"
          copyValue={user.username}
          {...copy}
        />

        <DescriptionItem
          label={t(
            "profile.general.lastLogin",
          )}
          value={
            user.lastLoginAt ? (
              <time
                dateTime={user.lastLoginAt}
                title={formatDateTime(
                  user.lastLoginAt,
                  locale,
                )}
              >
                {formatRelativeTime(
                  user.lastLoginAt,
                  locale,
                )}
              </time>
            ) : null
          }
          emptyLabel={t(
            "list.neverSignedIn",
          )}
        />

        <DescriptionItem
          label={t("profile.general.mfa")}
          value={
            user.mfaEnabled
              ? t("profile.general.mfaOn")
              : t("profile.general.mfaOff")
          }
        />

        <DescriptionItem
          label={t(
            "profile.general.created",
          )}
          value={formatDateTime(
            user.createdAt,
            locale,
          )}
        />

        <DescriptionItem
          label={t(
            "profile.general.updated",
          )}
          value={
            user.updatedAt
              ? formatDateTime(
                  user.updatedAt,
                  locale,
                )
              : null
          }
        />
      </DescriptionList>
    </div>
  );
}
