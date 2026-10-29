import {
  useMemo,
  useState,
} from "react";

import {
  CirclePause,
  CirclePlay,
  FileStack,
  Lock,
  Pencil,
  Plus,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  RowActionsMenu,
  SegmentedControl,
  Skeleton,
  StatusBadge,
  Switch,
  toast,
  type RowActionItem,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  VoucherDirectionBadge,
} from "../../inventory/vouchers/components/voucher-badges";

import {
  VoucherTypeFormSheet,
} from "../../inventory/vouchers/components/VoucherTypeFormSheet";

import {
  useVoucherTypeLabel,
} from "../../inventory/vouchers/use-voucher-type-label";

import {
  sortVoucherTypes,
} from "../../inventory/vouchers/voucher-logic";

import {
  useUpdateVoucherType,
  useVoucherTypes,
} from "../../inventory/vouchers/vouchers.queries";

import type {
  VoucherDirection,
  VoucherType,
} from "../../inventory/vouchers/vouchers.types";

/*
 * ==========================================
 * VOUCHER TYPES — /settings/voucher-types
 * ==========================================
 *
 * GET /inventory/voucher-types?include_inactive=true
 * (inv.voucher_type.manage — head office;
 * Inventory Completion v1.5 §5.3)
 *
 * The list people pick from on a voucher:
 * "Kitchen issue", "Hospitality", "Purchase"…
 * - In / Out tabs, "Show stopped"
 * - each type: name, what it does (effect),
 *   "Ready-made" for the 11 built-in ones,
 *   list order, status
 * - ⋯: edit (name, order; effect only on the
 *   owner's unused types), stop / reactivate
 *   (a stopped type leaves the list; old
 *   vouchers still show it)
 * - No delete.
 */
export function VoucherTypesPage() {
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

  const typeLabel =
    useVoucherTypeLabel();

  const [
    direction,
    setDirection,
  ] =
    useState<VoucherDirection>("out");

  const [
    showStopped,
    setShowStopped,
  ] =
    useState(false);

  const [
    editing,
    setEditing,
  ] =
    useState<VoucherType | null | undefined>(
      undefined,
    );

  const query =
    useVoucherTypes({
      includeInactive: true,
    });

  const all =
    useMemo(
      () =>
        sortVoucherTypes(
          (query.data ?? []).filter(
            (type) =>
              type.direction ===
              direction,
          ),
          locale,
        ),
      [query.data, direction, locale],
    );

  const shown =
    showStopped
      ? all
      : all.filter(
          (type) =>
            type.isActive,
        );

  const stoppedCount =
    all.length -
    all.filter(
      (type) =>
        type.isActive,
    ).length;

  const countOf =
    (value: VoucherDirection) =>
      (query.data ?? []).filter(
        (type) =>
          type.direction === value &&
          type.isActive,
      ).length;

  const addButton = (
    <Button
      onClick={() =>
        setEditing(null)
      }
    >
      <Plus
        aria-hidden="true"
        className="size-4"
      />
      {t("voucherTypes.add")}
    </Button>
  );

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("voucherTypes.title")}
        description={t(
          "voucherTypes.description",
        )}
        actions={addButton}
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="w-full sm:w-80">
          <SegmentedControl
            aria-label={t(
              "voucherTypes.fields.direction",
            )}
            dir={i18n.dir()}
            value={direction}
            onValueChange={(value) =>
              setDirection(
                value as VoucherDirection,
              )
            }
            options={(["out", "in"] as const).map(
              (value) => ({
                value,
                label: t(
                  `vouchers.direction.${value}`,
                ),
                count: query.data
                  ? countOf(value)
                  : undefined,
              }),
            )}
          />
        </div>

        {stoppedCount > 0 && (
          <label className="inline-flex items-center gap-2 type-body-sm text-fg-secondary">
            <Switch
              checked={showStopped}
              onCheckedChange={
                setShowStopped
              }
            />
            {t("voucherTypes.showStopped", {
              count: stoppedCount,
            })}
          </label>
        )}
      </div>

      {query.isPending ? (
        <div
          aria-busy="true"
          className="space-y-2"
        >
          {[0, 1, 2, 3].map(
            (index) => (
              <Skeleton
                key={index}
                className="h-16 rounded-card"
              />
            ),
          )}
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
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
        </div>
      ) : shown.length === 0 ? (
        <div className="rounded-card border border-dashed border-border py-10">
          <EmptyState
            icon={
              <FileStack
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t(
              "voucherTypes.empty.title",
            )}
            description={t(
              "voucherTypes.empty.description",
            )}
            action={addButton}
          />
        </div>
      ) : (
        <ul className="divide-y divide-table-divider overflow-hidden rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
          {shown.map(
            (type) => (
              <TypeRow
                key={type.id}
                type={type}
                label={typeLabel(type)}
                onEdit={() =>
                  setEditing(type)
                }
              />
            ),
          )}
        </ul>
      )}

      <VoucherTypeFormSheet
        open={editing !== undefined}
        onOpenChange={(open) => {
          if (!open) {
            setEditing(undefined);
          }
        }}
        type={editing ?? null}
        defaultDirection={direction}
      />
    </section>
  );
}

function TypeRow({
  type,
  label,
  onEdit,
}: {
  type: VoucherType;
  label: string;
  onEdit: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const update =
    useUpdateVoucherType(
      type.id,
    );

  const toggle =
    () =>
      update.mutate(
        {
          is_active:
            !type.isActive,
        },
        {
          onSuccess: () =>
            toast.success(
              type.isActive
                ? t("voucherTypes.stopped", {
                    name: label,
                  })
                : t("voucherTypes.activated", {
                    name: label,
                  }),
            ),
          onError: (error) => {
            const mapped =
              mapServerError(
                error,
              );

            toast.error(
              tErrors(
                mapped.alert?.messageKey ??
                  "server.GENERIC",
                mapped.alert?.values,
              ),
            );
          },
        },
      );

  const items: RowActionItem[] = [
    {
      id: "edit",
      label: t("voucherTypes.actions.edit"),
      icon: <Pencil />,
      onSelect: onEdit,
    },
    type.isActive
      ? {
          id: "stop",
          label: t("voucherTypes.actions.stop"),
          icon: <CirclePause />,
          destructive: true,
          separatorBefore: true,
          disabled: update.isPending,
          onSelect: toggle,
        }
      : {
          id: "activate",
          label: t("voucherTypes.actions.activate"),
          icon: <CirclePlay />,
          separatorBefore: true,
          disabled: update.isPending,
          onSelect: toggle,
        },
  ];

  return (
    <li
      className={`
        flex
        flex-col
        gap-2
        px-4
        py-3.5
        sm:flex-row
        sm:items-center
        sm:gap-4
        ${
          type.isActive
            ? ""
            : "opacity-70"
        }
      `}
    >
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-fg">
            {label}
          </span>
          {type.isSystem && (
            <Badge variant="neutral">
              <Lock
                aria-hidden="true"
                className="me-1 size-3"
              />
              {t("voucherTypes.readyMade")}
            </Badge>
          )}
          {type.numberPrefix && (
            <Badge
              variant="neutral"
              title={t(
                "voucherTypes.fields.prefix",
              )}
            >
              <span dir="ltr">
                {type.numberPrefix}-…
              </span>
            </Badge>
          )}
        </p>
        <p className="type-caption text-fg-secondary">
          {t(
            `vouchers.effects.${type.direction}.${type.baseEffect}.label`,
          )}
          {" · "}
          {t(
            `vouchers.effects.${type.direction}.${type.baseEffect}.description`,
          )}
        </p>
      </div>

      <div className="flex items-center gap-3">
        <VoucherDirectionBadge
          direction={type.direction}
        />
        <span
          title={t(
            "voucherTypes.fields.order",
          )}
          className="type-caption tabular-nums text-fg-muted"
        >
          #{type.sortOrder}
        </span>
        {!type.isActive && (
          <StatusBadge
            status="inactive"
            icon={<CirclePause />}
          >
            {t("voucherTypes.status.stopped")}
          </StatusBadge>
        )}
        <RowActionsMenu
          dir={i18n.dir()}
          label={t("common.actionsFor", {
            name: label,
          })}
          items={items}
        />
      </div>
    </li>
  );
}
