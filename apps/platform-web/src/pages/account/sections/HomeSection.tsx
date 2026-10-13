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
  LastPayslipCard,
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
 *  [ Welcome back, Sara Nabil   date · 08:42 ● ]
 *  [ annual ][ net ][ late ][ overtime ]
 *  [ today's punches ][ my day ][ next shifts ]
 *  [ requests & corrections    ][ security    ]
 *
 * Phones: "my day" (the punch) comes first.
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
        <h1 className="sr-only">{t("sections.home.title")}</h1>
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
      <h1 className="sr-only">{t("sections.home.title")}</h1>

      <WelcomeHero me={me} />

      <TodayStats me={me} />

      <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 xl:grid-cols-3">
        <div className="order-2 min-w-0 xl:order-1">
          <TodayPunchesCard me={me} />
        </div>
        <div className="order-1 min-w-0 xl:order-2">
          <TodayPanel me={me} />
        </div>
        <div className="order-3 min-w-0 md:col-span-2 xl:col-span-1">
          <UpcomingShiftsCard me={me} />
        </div>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
        <div className="min-w-0 xl:col-span-2">
          <RecentRequestsCard />
        </div>
        <div className="min-w-0 space-y-5">
          <LastPayslipCard />
          <SecurityShortcutsCard />
        </div>
      </div>
    </div>
  );
}
