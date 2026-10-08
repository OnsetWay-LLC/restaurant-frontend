import {
  UserRoundX,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ErrorState,
  InfoBanner,
  Skeleton,
} from "@onsetway/ui";

import {
  useAccount,
} from "../account-context";

import {
  MottoCard,
  RecentRequestsCard,
  SecurityShortcutsCard,
  TodayPunchesCard,
  TodayStats,
  UpcomingShiftsCard,
} from "../home/HomeCards";

import {
  TodayPanel,
} from "../home/TodayPanel";

import {
  WelcomeHero,
} from "../home/WelcomeHero";

/*
 * ==========================================
 * MY ACCOUNT — HOME (/account)
 * ==========================================
 *
 *  [ Welcome back, Sara Nabil · Employee   ]
 *  [ Today: clock + punch ][ motto card    ]
 *  [ net ][ late ][ overtime ]
 *  [ today's punches ][ my next shifts     ]
 *  [ my latest requests ][ security        ]
 *
 * Without an employee file: who I am, why
 * punching isn't here, and Security.
 */
export function HomeSection() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    me,
    link,
    today,
  } =
    useAccount();

  if (link === "pending") {
    return (
      <div className="space-y-5">
        <Skeleton className="h-44 w-full rounded-[1.5rem]" />
        <Skeleton className="h-64 w-full rounded-[1.25rem]" />
      </div>
    );
  }

  if (!me) {
    /*
     * Offline / server error — not "you're not
     * an employee": offer a retry.
     */
    const failed =
      link === "unavailable" &&
      ![401, 403, 404].includes(
        toApiError(today.error).status ?? 0,
      );

    return (
      <div className="space-y-5">
        <WelcomeHero me={null} />

        {(link === "not_linked" || link === "not_active") && (
          <InfoBanner
            tone="neutral"
            icon={<UserRoundX />}
            title={t(
              link === "not_linked"
                ? "identity.notLinked.title"
                : "identity.notActive.title",
            )}
            description={t(
              link === "not_linked"
                ? "identity.notLinked.description"
                : "identity.notActive.description",
            )}
          />
        )}

        {failed && (
          <ErrorState
            title={t("loadError")}
            onRetry={() => {
              void today.refetch();
            }}
            retryLabel={tCommon("composite.retry")}
          />
        )}

        <div className="max-w-2xl">
          <SecurityShortcutsCard />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <WelcomeHero me={me} />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <TodayPanel me={me} />
        <div className="hidden lg:block">
          <MottoCard />
        </div>
      </div>

      <TodayStats me={me} />

      <div className="grid gap-5 lg:grid-cols-2">
        <TodayPunchesCard me={me} />
        <UpcomingShiftsCard me={me} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <RecentRequestsCard />
        <SecurityShortcutsCard />
      </div>
    </div>
  );
}
