import {
  useState,
  type ReactNode,
} from "react";

import {
  ArrowRight,
  Building2,
  Hand,
  MapPin,
  Sparkles,
  Store,
} from "lucide-react";

import {
  mapServerError,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  SegmentedControl,
  SelectableCardGroup,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useSetSupplyLinkMode,
} from "../supply-links.queries";

import type {
  SupplyLinkMode,
} from "../supply-links.types";

/*
 * ==========================================
 * HOW LINKS ARE MADE (automatic / manual)
 * ==========================================
 *
 * Automatic (default): the system makes and
 * keeps these links itself —
 *
 *   Any supplier ──▶ Main warehouses ──▶ Branch warehouses
 *                    Main warehouses ◀── Branch warehouses (returns)
 *
 * Manual: the owner makes every link.
 *
 * Changing it is an owner decision
 * (inv.settings.configure, whole
 * restaurant). Automatic → manual asks what
 * to do with the automatic links.
 */
export function SupplyModeCard({
  mode,
  isLoading,
  canChange,
  autoLinkCount,
}: {
  mode: SupplyLinkMode | undefined;
  isLoading: boolean;
  canChange: boolean;
  autoLinkCount: number;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const [
    pending,
    setPending,
  ] =
    useState<SupplyLinkMode | null>(null);

  if (isLoading) {
    return (
      <Skeleton className="h-44 rounded-card" />
    );
  }

  const automatic =
    mode !== "manual";

  return (
    <section className="rounded-card border border-border bg-surface p-5 shadow-xs dark:shadow-none">
      <div className="flex flex-col gap-4 xl:flex-row xl:items-start xl:justify-between">
        <div className="min-w-0 space-y-1.5">
          <p className="type-caption font-semibold uppercase tracking-wide text-fg-muted">
            {t("supplyLinks.mode.label")}
          </p>
          <h2 className="flex items-center gap-2 type-section-title font-semibold text-fg">
            {automatic ? (
              <Sparkles
                aria-hidden="true"
                className="size-5 text-brand-primary"
              />
            ) : (
              <Hand
                aria-hidden="true"
                className="size-5 text-brand-primary"
              />
            )}
            {t(`supplyLinks.mode.${automatic ? "automatic" : "manual"}.title`)}
          </h2>
          <p className="max-w-2xl type-body-sm text-fg-secondary">
            {t(`supplyLinks.mode.${automatic ? "automatic" : "manual"}.description`)}
          </p>
        </div>

        {canChange ? (
          <SegmentedControl
            aria-label={t("supplyLinks.mode.label")}
            dir={i18n.dir()}
            size="sm"
            className="w-full shrink-0 sm:w-72"
            value={automatic ? "automatic" : "manual"}
            onValueChange={(next) => {
              if (next !== (automatic ? "automatic" : "manual")) {
                setPending(next as SupplyLinkMode);
              }
            }}
            options={[
              {
                value: "automatic",
                label: t("supplyLinks.mode.automatic.short"),
                icon: <Sparkles />,
              },
              {
                value: "manual",
                label: t("supplyLinks.mode.manual.short"),
                icon: <Hand />,
              },
            ]}
          />
        ) : (
          <p className="type-caption text-fg-muted lg:max-w-56">
            {t("supplyLinks.mode.ownerOnly")}
          </p>
        )}
      </div>

      {automatic && (
        <div className="mt-5 grid gap-2 rounded-input border border-dashed border-border bg-surface-muted p-4">
          <FlowLine>
            <Node icon={<Store />} label={t("supplyLinks.mode.flow.anySupplier")} />
            <Arrow />
            <Node icon={<Building2 />} label={t("supplyLinks.mode.flow.main")} />
            <Arrow />
            <Node icon={<MapPin />} label={t("supplyLinks.mode.flow.branches")} />
          </FlowLine>
          <FlowLine>
            <Node icon={<MapPin />} label={t("supplyLinks.mode.flow.branches")} />
            <Arrow />
            <Node icon={<Building2 />} label={t("supplyLinks.mode.flow.main")} />
            <span className="type-caption text-fg-muted">
              {t("supplyLinks.mode.flow.returns")}
            </span>
          </FlowLine>
          <p className="type-caption text-fg-muted">
            {t("supplyLinks.mode.flow.note")}
          </p>
        </div>
      )}

      {pending === "manual" && (
        <ToManualDialog
          autoLinkCount={autoLinkCount}
          onClose={() =>
            setPending(null)
          }
        />
      )}

      {pending === "automatic" && (
        <ToAutomaticDialog
          onClose={() =>
            setPending(null)
          }
        />
      )}
    </section>
  );
}

function FlowLine({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {children}
    </div>
  );
}

function Node({
  icon,
  label,
}: {
  icon: ReactNode;
  label: string;
}) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-chip border border-border bg-surface px-2.5 py-1 type-caption font-semibold text-fg [&_svg]:size-3.5 [&_svg]:text-brand-primary">
      {icon}
      {label}
    </span>
  );
}

function Arrow() {
  return (
    <ArrowRight
      aria-hidden="true"
      className="size-4 shrink-0 text-brand-primary rtl:rotate-180"
    />
  );
}

/*
 * Automatic → manual: delete the automatic
 * links, or keep them and add more.
 */
function ToManualDialog({
  autoLinkCount,
  onClose,
}: {
  autoLinkCount: number;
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

  const setMode =
    useSetSupplyLinkMode();

  const [
    choice,
    setChoice,
  ] =
    useState<"keep" | "remove">("keep");

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={t("supplyLinks.mode.toManual.title")}
      description={t("supplyLinks.mode.toManual.description")}
      cancelLabel={tCommon("actions.cancel")}
      confirmLabel={t("supplyLinks.mode.toManual.confirm")}
      confirmVariant={choice === "remove" ? "destructive" : "primary"}
      onConfirm={async () => {
        const result =
          await setMode.mutateAsync({
            mode: "manual",
            remove_auto_links: choice === "remove",
          });

        toast.success(
          choice === "remove"
            ? t("supplyLinks.mode.toManual.removed", {
                count: result.removed_auto_links ?? autoLinkCount,
              })
            : t("supplyLinks.mode.toManual.kept"),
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
      <SelectableCardGroup
        aria-label={t("supplyLinks.mode.toManual.title")}
        dir={i18n.dir()}
        value={choice}
        onValueChange={(next) =>
          setChoice(next as "keep" | "remove")
        }
        options={[
          {
            value: "keep",
            title: t("supplyLinks.mode.toManual.keep"),
            description: t("supplyLinks.mode.toManual.keepHint"),
          },
          {
            value: "remove",
            title: t("supplyLinks.mode.toManual.remove", {
              count: autoLinkCount,
            }),
            description: t("supplyLinks.mode.toManual.removeHint"),
          },
        ]}
      />
    </ConfirmDialog>
  );
}

/*
 * Manual → automatic: the system fills in
 * the missing links.
 */
function ToAutomaticDialog({
  onClose,
}: {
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

  const setMode =
    useSetSupplyLinkMode();

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) {
          onClose();
        }
      }}
      title={t("supplyLinks.mode.toAutomatic.title")}
      description={t("supplyLinks.mode.toAutomatic.description")}
      cancelLabel={tCommon("actions.cancel")}
      confirmLabel={t("supplyLinks.mode.toAutomatic.confirm")}
      confirmVariant="primary"
      onConfirm={async () => {
        await setMode.mutateAsync({
          mode: "automatic",
        });

        toast.success(
          t("supplyLinks.mode.toAutomatic.done"),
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
    />
  );
}
