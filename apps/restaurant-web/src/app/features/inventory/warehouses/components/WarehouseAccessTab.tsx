import {
  useState,
} from "react";

import {
  KeyRound,
  LockKeyhole,
  LockKeyholeOpen,
  Plus,
  Trash2,
} from "lucide-react";

import {
  formatDay,
  todayDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Combobox,
  ConfirmDialog,
  ErrorState,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  toast,
} from "@onsetway/ui";

import {
  useCanForBranch,
} from "../../../../lib/use-head-office-can";

import {
  useUsersList,
} from "../../../security/users/users.queries";

import {
  SettingsCard,
} from "../../components/SettingsCard";

import {
  INV,
} from "../../inventory-permissions";

import {
  isGrantValid,
  isRestricted,
  toCreateGrant,
  validateGrantForm,
  type GrantFormErrors,
} from "../warehouse-rules-logic";

import {
  useAccessGrants,
  useAddAccessGrant,
  useRemoveAccessGrant,
} from "../warehouse-rules.queries";

import {
  ACCESS_LEVELS,
  type AccessGrant,
  type AccessGrantForm,
  type AccessLevel,
} from "../warehouse-rules.types";

import type {
  Warehouse,
} from "../warehouses.types";

/*
 * ==========================================
 * ACCESS TAB (one warehouse) — W4 §8
 * ==========================================
 *
 * GET/POST /inventory/warehouses/:id/access-grants
 * DELETE   …/access-grants/:grantId
 * (inv.warehouse.access.view | manage, on the
 * warehouse's branch)
 *
 * With at least one valid grant the
 * warehouse is restricted: only people with
 * "operate" post manual / transfer / count
 * movements on it (POS, purchasing and
 * production are not affected). No exception
 * for the owner — grant yourself first.
 */
export function WarehouseAccessTab({
  warehouse,
}: {
  warehouse: Warehouse;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const showError =
    useErrorToast();

  const canManage =
    useCanForBranch(
      INV.warehouseAccessManage,
      warehouse.branchId,
    ) &&
    !warehouse.archivedAt;

  const query =
    useAccessGrants(
      warehouse.id,
    );

  const add =
    useAddAccessGrant(
      warehouse.id,
    );

  const remove =
    useRemoveAccessGrant(
      warehouse.id,
    );

  const users =
    useUsersList({
      page: 1,
      limit: 100,
      status: "active",
    });

  const [
    now,
  ] =
    useState(
      () => new Date(),
    );

  const [
    today,
  ] =
    useState(
      () => todayDay(),
    );

  const [
    form,
    setForm,
  ] =
    useState<AccessGrantForm>({
      userId: "",
      level: "operate",
      expiresOn: "",
    });

  const [
    errors,
    setErrors,
  ] =
    useState<GrantFormErrors>({});

  const [
    removing,
    setRemoving,
  ] =
    useState<AccessGrant | null>(null);

  const grants =
    query.data ?? [];

  const people =
    users.data?.items ?? [];

  const nameOf =
    (grant: AccessGrant) =>
      grant.userName ??
      people.find(
        (person) =>
          person.id === grant.userId,
      )?.fullName ??
      t("warehouseAccess.unknownUser");

  const onAdd =
    async () => {
      const found =
        validateGrantForm(
          form,
          today,
        );

      setErrors(found);

      if (Object.keys(found).length > 0) {
        return;
      }

      try {
        await add.mutateAsync(
          toCreateGrant(form),
        );

        setForm({
          userId: "",
          level: "operate",
          expiresOn: "",
        });
        toast.success(
          t("warehouseAccess.added"),
        );
      } catch (error) {
        showError(error);
      }
    };

  if (query.isPending) {
    return <Skeleton className="h-48 w-full rounded-card" />;
  }

  if (query.isError) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <ErrorState
          title={tCommon("composite.errorTitle")}
          retryLabel={tCommon("composite.retry")}
          onRetry={() => {
            void query.refetch();
          }}
        />
      </div>
    );
  }

  const restricted =
    isRestricted(
      grants,
      now,
    );

  return (
    <div className="space-y-4">
      <InfoBanner
        tone={
          restricted
            ? "warning"
            : "neutral"
        }
        icon={
          restricted ? (
            <LockKeyhole />
          ) : (
            <LockKeyholeOpen />
          )
        }
        title={
          restricted
            ? t("warehouseAccess.restricted.title")
            : t("warehouseAccess.open.title")
        }
        description={
          restricted
            ? t("warehouseAccess.restricted.description")
            : t("warehouseAccess.open.description")
        }
      />

      {canManage && (
        <SettingsCard
          icon={<KeyRound />}
          title={t("warehouseAccess.addTitle")}
          description={t("warehouseAccess.addHint")}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="grant-user"
              label={t("warehouseAccess.user")}
              required
              error={
                errors.userId
                  ? t(errors.userId)
                  : undefined
              }
            >
              <Combobox
                id="grant-user"
                isInvalid={Boolean(errors.userId)}
                options={people
                  .filter(
                    (person) =>
                      !grants.some(
                        (grant) =>
                          grant.userId === person.id,
                      ),
                  )
                  .map(
                    (person) => ({
                      value: person.id,
                      label: person.fullName,
                    }),
                  )}
                value={form.userId}
                onValueChange={(value) => {
                  setErrors({});
                  setForm((current) => ({
                    ...current,
                    userId: value,
                  }));
                }}
                placeholder={t("warehouseAccess.pickUser")}
                emptyLabel={t("common.noMatches")}
              />
            </FormField>
            <FormField
              id="grant-expires"
              label={`${t("warehouseAccess.expiresOn")} (${t("common.optional")})`}
              error={
                errors.expiresOn
                  ? t(errors.expiresOn)
                  : undefined
              }
            >
              <Input
                id="grant-expires"
                type="date"
                dir="ltr"
                min={today}
                isInvalid={Boolean(errors.expiresOn)}
                value={form.expiresOn}
                onChange={(event) => {
                  setErrors({});
                  setForm((current) => ({
                    ...current,
                    expiresOn:
                      event.target.value,
                  }));
                }}
              />
            </FormField>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedControl
              aria-label={t("warehouseAccess.level")}
              dir={i18n.dir()}
              size="sm"
              value={form.level}
              onValueChange={(value) =>
                setForm((current) => ({
                  ...current,
                  level:
                    value as AccessLevel,
                }))
              }
              options={ACCESS_LEVELS.map(
                (level) => ({
                  value: level,
                  label: t(`warehouseAccess.levels.${level}`),
                }),
              )}
            />
            <Button
              size="sm"
              isLoading={add.isPending}
              onClick={() => {
                void onAdd();
              }}
            >
              <Plus
                aria-hidden="true"
                className="size-4"
              />
              {t("warehouseAccess.add")}
            </Button>
          </div>
        </SettingsCard>
      )}

      {grants.length === 0 ? (
        <p className="rounded-card border border-dashed border-border bg-surface px-4 py-6 text-center type-body-sm text-fg-muted">
          {t("warehouseAccess.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface">
          {grants.map(
            (grant) => {
              const valid =
                isGrantValid(
                  grant,
                  now,
                );

              return (
                <li
                  key={grant.id}
                  className={`flex items-center gap-3 px-4 py-3 ${
                    valid
                      ? ""
                      : "opacity-60"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="truncate type-body-sm font-medium text-fg">
                      {nameOf(grant)}
                    </p>
                    <p className="type-caption text-fg-secondary">
                      {grant.expiresAt
                        ? valid
                          ? t("warehouseAccess.until", {
                              date: formatDay(grant.expiresAt.slice(0, 10), locale),
                            })
                          : t("warehouseAccess.expired")
                        : t("warehouseAccess.noEnd")}
                    </p>
                  </div>
                  <StatusBadge
                    status={
                      grant.level === "operate"
                        ? "active"
                        : "info"
                    }
                  >
                    {t(`warehouseAccess.levels.${grant.level}`)}
                  </StatusBadge>
                  {canManage && (
                    <IconButton
                      variant="ghost"
                      size="sm"
                      icon={<Trash2 />}
                      aria-label={t("warehouseAccess.remove", {
                        name: nameOf(grant),
                      })}
                      onClick={() =>
                        setRemoving(grant)
                      }
                    />
                  )}
                </li>
              );
            },
          )}
        </ul>
      )}

      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setRemoving(null);
            }
          }}
          title={t("warehouseAccess.removeTitle", {
            name: nameOf(removing),
          })}
          description={
            grants.filter((grant) => isGrantValid(grant, now)).length === 1 &&
            isGrantValid(removing, now)
              ? t("warehouseAccess.removeLastDescription")
              : t("warehouseAccess.removeDescription")
          }
          cancelLabel={t("common.cancel")}
          confirmLabel={t("warehouseAccess.removeConfirm")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(
              removing.id,
            );

            toast.success(
              t("warehouseAccess.removed"),
            );
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
