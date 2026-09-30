import {
  useState,
} from "react";

import {
  History,
  Lock,
  TriangleAlert,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StatusBadge,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../../../lib/server-errors";

import {
  formatQty,
} from "../../../inventory-format";

import {
  UnitPicker,
} from "../../../uom/components/UnitPicker";

import {
  readNumber,
} from "../../../uom/uom-logic";

import {
  useFactorHistory,
  useReviseFactor,
  useSetBaseUnit,
  useSetDisplaySettings,
} from "../../../uom/uom.queries";

import type {
  ItemUnit,
} from "../../../uom/uom.types";

import {
  useInventoryLookups,
} from "../../../use-inventory-lookups";

import type {
  Item,
} from "../../items.types";

function useShowError() {
  const {
    t,
  } =
    useTranslation(
      "errors",
    );

  return (error: unknown) => {
    const mapped =
      mapServerError(
        error,
      );

    toast.error(
      t(
        mapped.alert?.messageKey ??
          "server.GENERIC",
        mapped.alert?.values,
      ),
    );
  };
}

/*
 * ==========================================
 * CHANGE THE BASE UNIT
 * ==========================================
 *
 * PUT /units-of-measure/items/:id/base-unit
 * { unit_id } (uom.item-unit.configure, §5)
 *
 * Only before the item's first movement:
 * after that the server answers 409
 * BASE_UNIT_LOCKED_HAS_MOVEMENTS (§19). We
 * say so up front when we know it has
 * movements.
 */
export function ChangeBaseUnitDialog({
  item,
  hasMovements,
  onOpenChange,
}: {
  item: Item;

  /*
   * true / false when known, null when the
   * user can't read movements.
   */
  hasMovements: boolean | null;

  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const setBase =
    useSetBaseUnit(item.id);

  const showError =
    useShowError();

  const [
    unitId,
    setUnitId,
  ] =
    useState("");

  const locked =
    hasMovements === true;

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("itemUnits.changeBase.title", {
        item: item.name,
      })}
      description={t(
        "itemUnits.changeBase.description",
        {
          unit: lookups.unitName(
            item.baseUomId,
          ),
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "itemUnits.changeBase.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        locked ||
        !unitId ||
        unitId ===
          item.baseUomId
      }
      onConfirm={async () => {
        await setBase.mutateAsync(
          unitId,
        );

        toast.success(
          t("itemUnits.changeBase.success", {
            unit: lookups.unitName(
              unitId,
            ),
          }),
        );
      }}
      onConfirmError={showError}
    >
      {locked ? (
        <InfoBanner
          tone="warning"
          icon={<Lock />}
          title={t(
            "itemUnits.changeBase.lockedTitle",
          )}
          description={t(
            "itemUnits.changeBase.lockedDescription",
          )}
        />
      ) : (
        <FormField
          id="change-base-unit"
          label={t(
            "itemUnits.changeBase.newUnit",
          )}
        >
          <UnitPicker
            id="change-base-unit"
            value={unitId}
            onChange={setUnitId}
            include={(unit) =>
              unit.id !==
              item.baseUomId
            }
            placeholder={t(
              "itemUnits.changeBase.placeholder",
            )}
          />
        </FormField>
      )}
    </ConfirmDialog>
  );
}

/*
 * ==========================================
 * CHANGE A FACTOR
 * ==========================================
 *
 * POST …/units/:linkId/actions/revise-factor
 * { new_factor, reason } (§12)
 *
 * e.g. the supplier's carton goes from 24 to
 * 20 pieces. The server decides whether the
 * old factor becomes history (used before)
 * or is simply updated; the same factor
 * again is a success with a warning.
 */
export function ReviseFactorDialog({
  item,
  link,
  onOpenChange,
}: {
  item: Item;
  link: ItemUnit;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const revise =
    useReviseFactor(item.id);

  const showError =
    useShowError();

  const [
    factor,
    setFactor,
  ] =
    useState("");

  const [
    reason,
    setReason,
  ] =
    useState("");

  const number =
    readNumber(factor);

  const valid =
    Number.isFinite(number) &&
    number > 0 &&
    reason.trim().length >= 3;

  const isCompound =
    link.parentLinkId !== null &&
    link.factorToParent !== null;

  const unitName =
    lookups.unitName(link.unitId);

  const baseShort =
    lookups.unitShort(
      item.baseUomId,
    );

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("itemUnits.revise.title", {
        unit: unitName,
      })}
      description={t(
        "itemUnits.revise.description",
        {
          current: formatQty(
            link.factorToBase,
            lookups.locale,
          ),
          base: baseShort,
          unit: unitName,
        },
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(
        "itemUnits.revise.confirm",
      )}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={!valid}
      onConfirm={async () => {
        const result =
          await revise.mutateAsync({
            linkId: link.id,
            factor: number,
            reason: reason.trim(),
          });

        if (result.warning) {
          toast.info(
            t("itemUnits.revise.same"),
          );
        } else {
          toast.success(
            result.createdNewVersion
              ? t(
                  "itemUnits.revise.newVersion",
                )
              : t(
                  "itemUnits.revise.updated",
                ),
          );
        }
      }}
      onConfirmError={(error) => {
        if (
          toApiError(error).code ===
          "CONCURRENT_REVISION_CONFLICT"
        ) {
          onOpenChange(false);
        }

        showError(error);
      }}
    >
      <div className="space-y-3">
        {isCompound && (
          <InfoBanner
            tone="info"
            icon={<TriangleAlert />}
            title={t(
              "itemUnits.revise.compoundNote",
            )}
          />
        )}

        <FormField
          id="revise-factor"
          label={t(
            "itemUnits.revise.newFactor",
            {
              unit: unitName,
              base: baseShort,
            },
          )}
          required
        >
          <Input
            id="revise-factor"
            inputMode="decimal"
            dir="ltr"
            autoComplete="off"
            autoFocus
            value={factor}
            onChange={(event) =>
              setFactor(
                event.target.value,
              )
            }
            className="text-lg font-semibold tabular-nums"
          />
        </FormField>

        <FormField
          id="revise-reason"
          label={t(
            "itemUnits.revise.reason",
          )}
          required
          description={t(
            "itemUnits.revise.reasonHint",
          )}
        >
          <Textarea
            id="revise-reason"
            rows={2}
            maxLength={255}
            value={reason}
            onChange={(event) =>
              setReason(
                event.target.value,
              )
            }
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

/*
 * ==========================================
 * FACTOR HISTORY (side panel)
 * ==========================================
 *
 * GET …/units/:linkId/history (§13) — every
 * version of this factor; the one without an
 * end date is in force.
 */
export function FactorHistorySheet({
  item,
  link,
  onOpenChange,
}: {
  item: Item;
  link: ItemUnit | null;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const query =
    useFactorHistory(
      item.id,
      link?.id ?? null,
    );

  const versions =
    [...(query.data ?? [])].sort(
      (a, b) =>
        b.effectiveFrom.localeCompare(
          a.effectiveFrom,
        ),
    );

  const baseShort =
    lookups.unitShort(
      item.baseUomId,
    );

  return (
    <Sheet
      open={link !== null}
      onOpenChange={onOpenChange}
    >
      <SheetContent
        title={t("itemUnits.history.title", {
          unit: link
            ? lookups.unitName(
                link.unitId,
              )
            : "",
        })}
        description={t(
          "itemUnits.history.description",
        )}
        closeLabel={tCommon("overlay.close")}
        size="md"
      >
        <SheetBody>
          {query.isPending ? (
            <div className="space-y-2">
              <Skeleton className="h-16 rounded-card" />
              <Skeleton className="h-16 rounded-card" />
            </div>
          ) : query.isError ? (
            <ErrorState
              title={tCommon("composite.errorTitle")}
              description={tCommon(
                "composite.errorDescription",
              )}
              retryLabel={tCommon("composite.retry")}
              onRetry={() => {
                void query.refetch();
              }}
            />
          ) : versions.length === 0 ? (
            <EmptyState
              icon={
                <History
                  aria-hidden="true"
                  className="size-6"
                />
              }
              title={t(
                "itemUnits.history.empty",
              )}
            />
          ) : (
            <ol className="relative space-y-3 border-s-2 border-brand-primary/20 ps-5">
              {versions.map(
                (version) => (
                  <li
                    key={version.id}
                    className="relative rounded-card border border-border bg-surface p-3.5"
                  >
                    <span
                      aria-hidden="true"
                      className={`
                        absolute
                        -start-[1.72rem]
                        top-4
                        size-3
                        rounded-full
                        ring-4
                        ring-app-bg
                        ${
                          version.effectiveTo
                            ? "bg-fg-muted"
                            : "bg-brand-primary"
                        }
                      `}
                    />
                    <div className="flex items-center justify-between gap-3">
                      <p className="type-body font-bold tabular-nums text-fg">
                        {formatQty(
                          version.factorToBase,
                          lookups.locale,
                        )}{" "}
                        {baseShort}
                      </p>
                      {!version.effectiveTo && (
                        <StatusBadge status="active">
                          {t(
                            "itemUnits.history.current",
                          )}
                        </StatusBadge>
                      )}
                    </div>
                    <p className="mt-1 type-caption text-fg-muted">
                      {version.effectiveTo
                        ? t(
                            "itemUnits.history.range",
                            {
                              from: formatDateTime(
                                version.effectiveFrom,
                                lookups.locale,
                              ),
                              to: formatDateTime(
                                version.effectiveTo,
                                lookups.locale,
                              ),
                            },
                          )
                        : t(
                            "itemUnits.history.since",
                            {
                              from: formatDateTime(
                                version.effectiveFrom,
                                lookups.locale,
                              ),
                            },
                          )}
                    </p>
                    {version.reason && (
                      <p className="mt-2 type-body-sm text-fg-secondary">
                        “{version.reason}”
                      </p>
                    )}
                  </li>
                ),
              )}
            </ol>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}

/*
 * ==========================================
 * SHOW IN TWO UNITS
 * ==========================================
 *
 * PATCH …/units/:linkId/display-settings
 * (§16) — "2 kg / 2000 g". The second unit
 * must be another unit of this item.
 */
export function DualDisplayDialog({
  item,
  link,
  links,
  onOpenChange,
}: {
  item: Item;
  link: ItemUnit;
  links: readonly ItemUnit[];
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const lookups =
    useInventoryLookups({
      withItems: false,
    });

  const save =
    useSetDisplaySettings(item.id);

  const showError =
    useShowError();

  const [
    enabled,
    setEnabled,
  ] =
    useState(
      link.showDualDisplay,
    );

  const [
    unitId,
    setUnitId,
  ] =
    useState(
      link.dualDisplayUnitId ?? "",
    );

  const others =
    links.filter(
      (other) =>
        other.unitId !==
        link.unitId,
    );

  const unitName =
    lookups.unitName(link.unitId);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("itemUnits.dual.title", {
        unit: unitName,
      })}
      description={t(
        "itemUnits.dual.description",
      )}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("common.save")}
      confirmLoadingLabel={t(
        "common.saving",
      )}
      confirmVariant="primary"
      confirmDisabled={
        enabled && !unitId
      }
      onConfirm={async () => {
        await save.mutateAsync({
          linkId: link.id,
          body: enabled
            ? {
                show_dual_display: true,
                dual_display_unit_id:
                  unitId,
              }
            : {
                show_dual_display: false,
              },
        });

        toast.success(
          t("itemUnits.dual.saved"),
        );
      }}
      onConfirmError={showError}
    >
      <div className="space-y-4">
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3.5">
          <span className="type-body-sm font-medium text-fg">
            {t("itemUnits.dual.toggle", {
              unit: unitName,
            })}
          </span>
          <Switch
            checked={enabled}
            onCheckedChange={setEnabled}
          />
        </label>

        {enabled && (
          <FormField
            id="dual-unit"
            label={t("itemUnits.dual.unit")}
            required
            description={
              others.length === 0
                ? t("itemUnits.dual.noOthers")
                : undefined
            }
          >
            <Select
              aria-label={t(
                "itemUnits.dual.unit",
              )}
              dir={i18n.dir()}
              value={unitId || undefined}
              onValueChange={setUnitId}
              placeholder={t(
                "itemUnits.dual.placeholder",
              )}
              disabled={
                others.length === 0
              }
              options={others.map(
                (other) => ({
                  value: other.unitId,
                  label:
                    lookups.unitName(
                      other.unitId,
                    ),
                }),
              )}
            />
          </FormField>
        )}

        {enabled && unitId && (
          <p className="rounded-card bg-brand-soft px-4 py-3 text-center type-body font-semibold text-fg">
            {t("itemUnits.dual.example", {
              first: lookups.unitShort(
                link.unitId,
              ),
              second: lookups.unitShort(
                unitId,
              ),
            })}
          </p>
        )}
      </div>
    </ConfirmDialog>
  );
}
