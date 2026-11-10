import {
  useMemo,
} from "react";

import {
  ArrowRight,
  Compass,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useAccessProfile,
  useAllowedPermissions,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  getAllowedFeatures,
} from "../build-navigation";

import {
  useTenantPermissions,
} from "../../lib/use-head-office-can";

import {
  RESTAURANT_FEATURES,
} from "../feature-registry";

import {
  ExpiryAlertCard,
} from "../inventory/batches/components/ExpiryAlertCard";

import {
  INV,
} from "../inventory/inventory-permissions";

import {
  KpiDashboard,
} from "./dashboard/KpiDashboard";

/*
 * Morning / afternoon / evening by the
 * device's local time.
 */
function greetingKey(date: Date): string {
  const hour = date.getHours();

  if (hour < 12) {
    return "home.greeting.morning";
  }

  if (hour < 18) {
    return "home.greeting.afternoon";
  }

  return "home.greeting.evening";
}

/*
 * ==========================================
 * RESTAURANT HOME
 * ==========================================
 *
 * Greeting + where you are (branch, date) +
 * batches expiring soon (inv.batch.view) +
 * shortcuts to exactly the screens this user
 * may open.
 */
export function HomePage() {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/common",
    );

  const {
    profile,
  } =
    useAccessProfile();

  const permissions =
    useAllowedPermissions();

  const tenantPermissions =
    useTenantPermissions();

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const shortcuts =
    useMemo(
      () =>
        getAllowedFeatures(
          RESTAURANT_FEATURES,
          permissions,
          tenantPermissions,
        ).filter(
          (feature) =>
            !feature.hidden &&
            feature.descriptionKey,
        ),
      [permissions, tenantPermissions],
    );

  const now =
    new Date();

  const firstName =
    (
      profile?.user.fullName ??
      profile?.user.username ??
      ""
    ).split(" ")[0];

  const branchLabel =
    selectedBranchId ===
    ALL_BRANCHES
      ? t("branch.allBranches")
      : branches.find(
          (branch) =>
            branch.id ===
            selectedBranchId,
        )?.name;

  const today =
    new Intl.DateTimeFormat(
      i18n.resolvedLanguage,
      {
        weekday: "long",
        day: "numeric",
        month: "long",
      },
    ).format(now);

  return (
    <div
      className="
        mx-auto
        max-w-6xl
        space-y-8
      "
    >
      {/* Greeting */}
      <header
        className="
          relative
          overflow-hidden
          rounded-card
          border
          border-border
          bg-surface
          px-6
          py-7
          sm:px-8
        "
      >
        <div
          aria-hidden="true"
          className="
            pointer-events-none
            absolute
            -end-16
            -top-20
            size-64
            rounded-full
            bg-brand-soft/60
            blur-3xl
            dark:bg-brand-soft/20
          "
        />

        <p
          className="
            relative
            type-label
            font-semibold
            uppercase
            tracking-[0.18em]
            text-brand-primary
          "
        >
          {today}
        </p>

        <h1
          className="
            relative
            mt-2
            font-serif
            text-[1.9rem]
            font-semibold
            leading-tight
            text-fg
            sm:text-[2.25rem]
          "
        >
          {t(
            greetingKey(now),
            {
              name: firstName,
            },
          )}
        </h1>

        <p
          className="
            relative
            mt-2
            type-body
            text-fg-secondary
          "
        >
          {branchLabel
            ? t(
                "home.workingIn",
                {
                  branch:
                    branchLabel,
                },
              )
            : t("home.subtitle")}
        </p>
      </header>

      {/* KPI dashboard (W5 §2: dashboard.view / dashboard.operations.view) */}
      <KpiDashboard />

      {/* Expiring soon (inv.batch.view) */}
      {permissions.has(
        INV.batchView,
      ) && (
        <ExpiryAlertCard />
      )}

      {/* Shortcuts */}
      {shortcuts.length > 0 ? (
        <section
          aria-labelledby="home-shortcuts"
          className="space-y-4"
        >
          <h2
            id="home-shortcuts"
            className="
              type-label
              font-semibold
              text-fg-secondary
            "
          >
            {t("home.shortcuts")}
          </h2>

          <ul
            className="
              grid
              gap-4
              sm:grid-cols-2
              xl:grid-cols-4
            "
          >
            {shortcuts.map(
              (feature) => {
                const Icon =
                  feature.icon;

                return (
                  <li
                    key={
                      feature.key
                    }
                  >
                    <Link
                      to={
                        "/" +
                        feature.path
                      }
                      className="
                        group
                        flex
                        h-full
                        flex-col
                        rounded-card
                        border
                        border-border
                        bg-surface
                        p-5
                        shadow-sm
                        transition-[transform,border-color,box-shadow]
                        duration-200
                        hover:-translate-y-0.5
                        hover:border-brand-primary/50
                        hover:shadow-md
                        focus-visible:outline-none
                        focus-visible:ring-2
                        focus-visible:ring-focus-ring
                        focus-visible:ring-offset-2
                        focus-visible:ring-offset-app-bg
                        motion-reduce:transition-none
                        motion-reduce:hover:translate-y-0
                      "
                    >
                      <span
                        className="
                          flex
                          size-11
                          items-center
                          justify-center
                          rounded-full
                          bg-brand-soft
                          text-brand-primary
                        "
                      >
                        <Icon
                          aria-hidden="true"
                          className="size-5"
                        />
                      </span>

                      <span
                        className="
                          mt-4
                          type-body
                          font-semibold
                          text-fg
                        "
                      >
                        {t(
                          feature.labelKey,
                        )}
                      </span>

                      <span
                        className="
                          mt-1
                          flex-1
                          type-body-sm
                          text-fg-secondary
                        "
                      >
                        {t(
                          feature.descriptionKey!,
                        )}
                      </span>

                      <span
                        className="
                          mt-4
                          inline-flex
                          items-center
                          gap-1.5
                          type-body-sm
                          font-medium
                          text-brand-primary
                        "
                      >
                        {t("home.open")}

                        <ArrowRight
                          aria-hidden="true"
                          className="
                            size-4
                            transition-transform
                            group-hover:translate-x-0.5
                            rtl:rotate-180
                            rtl:group-hover:-translate-x-0.5
                          "
                        />
                      </span>
                    </Link>
                  </li>
                );
              },
            )}
          </ul>
        </section>
      ) : (
        <div
          className="
            rounded-card
            border
            border-dashed
            border-border-strong
            bg-surface
          "
        >
          <EmptyState
            icon={
              <Compass
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "home.noShortcuts.title",
            )}
            description={t(
              "home.noShortcuts.description",
            )}
          />
        </div>
      )}
    </div>
  );
}
