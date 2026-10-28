import {
  useState,
} from "react";

import {
  ArrowRight,
  Hand,
  ListOrdered,
  Package,
  Power,
  PowerOff,
  Sparkles,
  Store,
  Trash2,
  Truck,
  Undo2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  DeleteEntityDialog,
  mapServerError,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  ConfirmDialog,
  FormField,
  IconTile,
  Input,
  RowActionsMenu,
  toast,
  type RowActionItem,
} from "@onsetway/ui";

import {
  WAREHOUSE_TYPE_ICON,
} from "../../components/inventory-style";

import {
  INV,
} from "../../inventory-permissions";

import {
  deleteEffect,
  isReturnLink,
} from "../supply-links-logic";

import {
  useDeleteSupplyLink,
  useUpdateSupplyLink,
} from "../supply-links.queries";

import type {
  LinkEnd,
  SupplyLink,
  SupplyLinkMode,
} from "../supply-links.types";

/*
 * ==========================================
 * ONE SUPPLY LINK
 * ==========================================
 *
 *  [Main store] ──▶ [Khalda store]  ✨ Automatic · Priority 1   ⋯
 *
 * The end that is "this warehouse" (on a
 * warehouse card / tab) is shown as a calm
 * chip; the other end links to its page.
 * Switched-off links are dimmed.
 */
export function SupplyLinkRow({
  link,
  currentWarehouseId,
  mode,
}: {
  link: SupplyLink;
  currentWarehouseId?: string;
  mode: SupplyLinkMode | undefined;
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

  const canEdit =
    useCan(
      INV.supplyLinkCreate,
    );

  const update =
    useUpdateSupplyLink();

  const remove =
    useDeleteSupplyLink();

  const [
    panel,
    setPanel,
  ] =
    useState<"priority" | "delete" | null>(null);

  /*
   * "Main store to Khalda store" — words, not
   * an arrow: an arrow between two Latin names
   * inside Arabic text points the wrong way.
   */
  const title =
    t("supplyLinks.routeName", {
      source: endName(link.source, t),
      target: link.target.name,
    });

  async function setActive(isActive: boolean) {
    try {
      await update.mutateAsync({
        linkId: link.id,
        body: {
          is_active: isActive,
        },
      });

      toast.success(
        t(
          isActive
            ? "supplyLinks.row.enabled"
            : "supplyLinks.row.disabled",
          {
            link: title,
          },
        ),
      );
    } catch (error) {
      const mapped =
        mapServerError(error);

      toast.error(
        tErrors(
          mapped.alert?.messageKey ??
            "server.GENERIC",
          mapped.alert?.values,
        ),
      );
    }
  }

  const items: RowActionItem[] =
    canEdit
      ? [
          {
            id: "priority",
            label: t("supplyLinks.row.changePriority"),
            icon: <ListOrdered />,
            onSelect: () =>
              setPanel("priority"),
          },
          link.isActive
            ? {
                id: "disable",
                label: t("supplyLinks.row.disable"),
                icon: <PowerOff />,
                onSelect: () => {
                  void setActive(false);
                },
              }
            : {
                id: "enable",
                label: t("supplyLinks.row.enable"),
                icon: <Power />,
                onSelect: () => {
                  void setActive(true);
                },
              },
          {
            id: "delete",
            label: t("supplyLinks.row.delete"),
            icon: <Trash2 />,
            destructive: true,
            separatorBefore: true,
            onSelect: () =>
              setPanel("delete"),
          },
        ]
      : [];

  const effect =
    deleteEffect(
      link,
      mode,
    );

  return (
    <li
      className={`flex flex-col gap-3 rounded-card border border-border p-3.5 sm:flex-row sm:items-center ${
        link.isActive
          ? "bg-surface shadow-xs dark:shadow-none"
          : "border-dashed bg-surface-muted opacity-70"
      }`}
    >
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <FlowEnd
          end={link.source}
          isCurrent={
            link.source.id ===
            currentWarehouseId
          }
        />
        <ArrowRight
          aria-hidden="true"
          className="size-5 shrink-0 text-brand-primary rtl:rotate-180"
        />
        <FlowEnd
          end={link.target}
          isCurrent={
            link.target.id ===
            currentWarehouseId
          }
        />
      </div>

      <div className="flex flex-wrap items-center gap-1.5 sm:justify-end">
        <Badge
          variant={
            link.priority === 1
              ? "primary"
              : "neutral"
          }
          className="tabular-nums"
        >
          {t("supplyLinks.priority", {
            priority: link.priority,
          })}
        </Badge>

        {link.origin === "auto" ? (
          <Badge variant="info">
            <Sparkles
              aria-hidden="true"
              className="size-3"
            />
            {t("supplyLinks.origin.auto")}
          </Badge>
        ) : (
          <Badge variant="neutral">
            <Hand
              aria-hidden="true"
              className="size-3"
            />
            {t("supplyLinks.origin.manual")}
          </Badge>
        )}

        {isReturnLink(link) && (
          <Badge variant="neutral">
            <Undo2
              aria-hidden="true"
              className="size-3"
            />
            {t("supplyLinks.return")}
          </Badge>
        )}

        {!link.isActive && (
          <Badge variant="warning">
            {t("supplyLinks.disabledBadge")}
          </Badge>
        )}

        {items.length > 0 && (
          <RowActionsMenu
            dir={i18n.dir()}
            label={t("supplyLinks.row.actions", {
              link: title,
            })}
            items={items}
          />
        )}
      </div>

      {panel === "priority" && (
        <PriorityDialog
          link={link}
          onClose={() =>
            setPanel(null)
          }
        />
      )}

      {panel === "delete" && (
        <DeleteEntityDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setPanel(null);
            }
          }}
          name={title}
          description={t(
            `supplyLinks.delete.${effect}`,
          )}
          hideOutcomes
          request={() =>
            remove.mutateAsync(
              link.id,
            )
          }
          successMessage={(outcome) =>
            t(
              outcome === "archived"
                ? "supplyLinks.delete.switchedOff"
                : "supplyLinks.delete.removed",
            )
          }
        />
      )}
    </li>
  );
}

function endName(
  end: LinkEnd,
  t: (key: string) => string,
): string {
  return end.kind === "anySupplier"
    ? t("supplyLinks.anySupplier")
    : end.name;
}

/*
 * One end: icon (main / branch warehouse,
 * supplier), name, and its branch.
 */
export function FlowEnd({
  end,
  isCurrent = false,
}: {
  end: LinkEnd;
  isCurrent?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const Icon =
    end.kind === "warehouse"
      ? (end.warehouseType
          ? WAREHOUSE_TYPE_ICON[end.warehouseType]
          : Package) ?? Package
      : end.kind === "supplier"
        ? Truck
        : Store;

  const name =
    endName(end, t);

  const caption =
    end.kind === "warehouse"
      ? (end.branchName ??
        t("supplyLinks.mainWarehouse"))
      : end.kind === "supplier"
        ? t("supplyLinks.supplier")
        : t("supplyLinks.anySupplierHint");

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <IconTile
        icon={<Icon />}
        size="sm"
        shape="circle"
      />
      <span className="min-w-0">
        {isCurrent ? (
          <span className="block truncate type-body-sm font-semibold text-fg">
            {name}
            <span className="ms-1.5 rounded-chip bg-brand-primary/10 px-1.5 py-0.5 type-caption font-medium text-brand-primary">
              {t("supplyLinks.here")}
            </span>
          </span>
        ) : end.kind === "warehouse" && end.id ? (
          <Link
            to={`/inventory/warehouses/${end.id}`}
            className="block truncate rounded-sm type-body-sm font-semibold text-fg transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {name}
          </Link>
        ) : end.kind === "supplier" && end.id ? (
          <Link
            to={`/purchasing/suppliers/${end.id}`}
            className="block truncate rounded-sm type-body-sm font-semibold text-fg transition-colors hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
          >
            {name}
          </Link>
        ) : (
          <span className="block truncate type-body-sm font-semibold text-fg">
            {name}
          </span>
        )}
        <span className="block truncate type-caption text-fg-muted">
          {caption}
        </span>
      </span>
    </div>
  );
}

/*
 * PATCH { priority }: 1 is asked first.
 */
function PriorityDialog({
  link,
  onClose,
}: {
  link: SupplyLink;
  onClose: () => void;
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

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const update =
    useUpdateSupplyLink();

  const [
    value,
    setValue,
  ] =
    useState(String(link.priority));

  const number =
    Number(value);

  const valid =
    Number.isInteger(number) &&
    number >= 1 &&
    number <= 99;

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={t("supplyLinks.priorityDialog.title")}
      description={t("supplyLinks.priorityDialog.description")}
      cancelLabel={tCommon("actions.cancel")}
      confirmLabel={tCommon("actions.save")}
      confirmVariant="primary"
      confirmDisabled={!valid || number === link.priority}
      onConfirm={async () => {
        await update.mutateAsync({
          linkId: link.id,
          body: {
            priority: number,
          },
        });

        toast.success(
          t("supplyLinks.priorityDialog.saved", {
            priority: number,
          }),
        );
      }}
      onConfirmError={(error) => {
        const mapped =
          mapServerError(error);

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }}
    >
      <FormField
        id={`priority-${link.id}`}
        label={t("supplyLinks.form.priority")}
        description={t("supplyLinks.form.priorityHint")}
        error={
          valid
            ? undefined
            : t("supplyLinks.form.errors.priority")
        }
      >
        <Input
          id={`priority-${link.id}`}
          type="number"
          inputMode="numeric"
          min={1}
          max={99}
          dir="ltr"
          className="w-28 tabular-nums"
          isInvalid={!valid}
          value={value}
          onChange={(event) =>
            setValue(
              event.target.value,
            )
          }
        />
      </FormField>
    </ConfirmDialog>
  );
}
