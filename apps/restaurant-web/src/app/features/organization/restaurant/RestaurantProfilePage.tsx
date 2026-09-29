import {
  useState,
} from "react";

import {
  Building2,
  Pencil,
  ShieldX,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  canAtTenant,
  useAccessProfile,
} from "@onsetway/access-control";

import {
  countryName,
  currencyName,
  formatDateTime,
  timeZoneLabel,
  timeZoneOffset,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from "@onsetway/ui";

import {
  EditRestaurantSheet,
} from "./components/EditRestaurantSheet";

import {
  useRestaurantProfile,
} from "./restaurant.queries";

/*
 * ==========================================
 * RESTAURANT PROFILE — /organization/restaurant
 * ==========================================
 *
 * GET /organization/restaurant
 * (org.restaurant.view, tenant scope)
 *
 * Two cards: general information and
 * localization (names, not codes). "Edit"
 * only with org.restaurant.update on the
 * whole restaurant.
 *
 * Someone who holds the view permission on
 * a branch only would get 403: we say so
 * plainly instead of calling the API.
 */
export function RestaurantProfilePage() {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/organization",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const {
    profile: access,
  } =
    useAccessProfile();

  const tenantView =
    Boolean(
      access &&
        canAtTenant(
          access,
          "org.restaurant.view",
        ),
    );

  const canEdit =
    Boolean(
      access &&
        canAtTenant(
          access,
          "org.restaurant.update",
        ),
    );

  const query =
    useRestaurantProfile(
      tenantView,
    );

  const [
    editOpen,
    setEditOpen,
  ] =
    useState(false);

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const restaurant =
    query.data;

  const header = (
    <PageHeader
      title={t("restaurant.title")}
      description={t(
        "restaurant.description",
      )}
      actions={
        canEdit &&
        restaurant ? (
          <Button
            onClick={() =>
              setEditOpen(true)
            }
          >
            <Pencil
              aria-hidden="true"
              className="size-4"
            />
            {t("restaurant.edit")}
          </Button>
        ) : undefined
      }
    />
  );

  if (!tenantView) {
    return (
      <section className="space-y-5">
        {header}
        <Panel>
          <EmptyState
            icon={
              <ShieldX
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "restaurant.branchOnly.title",
            )}
            description={t(
              "restaurant.branchOnly.description",
            )}
          />
        </Panel>
      </section>
    );
  }

  if (query.isPending) {
    return (
      <section className="space-y-5">
        {header}
        <div
          aria-busy="true"
          className="grid gap-5 lg:grid-cols-2"
        >
          {[0, 1].map(
            (card) => (
              <div
                key={card}
                className="space-y-4 rounded-card border border-border bg-surface p-5"
              >
                <Skeleton className="h-5 w-1/3" />
                {[0, 1, 2, 3].map(
                  (line) => (
                    <Skeleton
                      key={line}
                      className="h-4 w-full"
                    />
                  ),
                )}
              </div>
            ),
          )}
        </div>
      </section>
    );
  }

  if (query.isError || !restaurant) {
    const apiError =
      toApiError(
        query.error,
      );

    const notFound =
      apiError.code ===
        "RESTAURANT_PROFILE_NOT_FOUND" ||
      apiError.status === 404;

    const forbidden =
      apiError.status === 403;

    return (
      <section className="space-y-5">
        {header}
        <Panel>
          {notFound || forbidden ? (
            <EmptyState
              icon={
                forbidden ? (
                  <ShieldX
                    aria-hidden="true"
                    className="size-6"
                  />
                ) : (
                  <Building2
                    aria-hidden="true"
                    className="size-6"
                  />
                )
              }
              title={t(
                forbidden
                  ? "restaurant.branchOnly.title"
                  : "restaurant.notFound.title",
              )}
              description={t(
                forbidden
                  ? "restaurant.branchOnly.description"
                  : "restaurant.notFound.description",
              )}
            />
          ) : (
            <ErrorState
              title={tCommon(
                "composite.errorTitle",
              )}
              description={tCommon(
                "composite.errorDescription",
              )}
              retryLabel={tCommon(
                "composite.retry",
              )}
              onRetry={() => {
                void query.refetch();
              }}
            />
          )}
        </Panel>
      </section>
    );
  }

  const copy = {
    copyLabel:
      t("restaurant.copy"),
    copiedLabel:
      t("restaurant.copied"),
  };

  const offset =
    timeZoneOffset(
      restaurant.timezone,
    );

  return (
    <section className="space-y-5">
      {header}

      <div className="grid gap-5 lg:grid-cols-2">
        <DescriptionList
          title={t(
            "restaurant.sections.general",
          )}
          columns={1}
        >
          <DescriptionItem
            label={t("fields.name")}
            value={restaurant.name}
          />
          <DescriptionItem
            label={t("fields.legalName")}
            value={restaurant.legalName}
          />
          <DescriptionItem
            label={t("fields.email")}
            value={restaurant.email}
            dir="ltr"
            copyValue={
              restaurant.email ??
              undefined
            }
            {...copy}
          />
          <DescriptionItem
            label={t("fields.phone")}
            value={restaurant.phone}
            dir="ltr"
            copyValue={
              restaurant.phone ??
              undefined
            }
            {...copy}
          />
          <DescriptionItem
            label={t(
              "fields.commercialRegistrationNumber",
            )}
            value={
              restaurant.commercialRegistrationNumber
            }
            dir="ltr"
          />
          <DescriptionItem
            label={t("fields.taxNumber")}
            value={restaurant.taxNumber}
            dir="ltr"
          />
        </DescriptionList>

        <div className="space-y-5">
          <DescriptionList
            title={t(
              "restaurant.sections.localization",
            )}
            columns={1}
          >
            <DescriptionItem
              label={t("fields.country")}
              value={countryName(
                restaurant.countryCode,
                locale,
              )}
            />
            <DescriptionItem
              label={t("fields.currency")}
              value={`${currencyName(
                restaurant.currencyCode,
                locale,
              )} (${restaurant.currencyCode})`}
            />
            <DescriptionItem
              label={t("fields.timezone")}
              value={
                <span dir="ltr">
                  {timeZoneLabel(
                    restaurant.timezone,
                  )}
                  {offset
                    ? ` (${offset})`
                    : ""}
                </span>
              }
            />
          </DescriptionList>

          <p className="type-caption text-fg-muted">
            {t("restaurant.updatedAt", {
              date: formatDateTime(
                restaurant.updatedAt,
                locale,
              ),
            })}
          </p>
        </div>
      </div>

      {canEdit && (
        <EditRestaurantSheet
          open={editOpen}
          onOpenChange={
            setEditOpen
          }
          restaurant={
            restaurant
          }
        />
      )}
    </section>
  );
}

function Panel({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-card border border-border bg-surface py-10">
      {children}
    </div>
  );
}
