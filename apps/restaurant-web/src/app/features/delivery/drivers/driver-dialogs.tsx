import {
  useState,
} from "react";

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
  Input,
  SegmentedControl,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  allowedStatuses,
} from "../delivery-logic";

import {
  useCloseShift,
  useDriverShifts,
  useOpenShift,
  useSetAvailability,
} from "../delivery.queries";

import type {
  AvailabilityStatus,
  Driver,
} from "../delivery.types";

/*
 * ==========================================
 * DRIVER STATUS · SHIFTS (DLV §2)
 * ==========================================
 *
 * Available / on break need an open shift;
 * off shift needs none (close the shift);
 * suspending needs a reason and blocks new
 * shifts. A shift opens at one of the
 * driver's branches; one at a time.
 */
export function DriverStatusDialog({
  driver,
  onOpenChange,
}: {
  driver: Driver;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const options =
    allowedStatuses(driver);

  const [
    status,
    setStatus,
  ] =
    useState<AvailabilityStatus>(options[0] ?? "off_shift");

  const [
    reason,
    setReason,
  ] =
    useState("");

  const run =
    useSetAvailability();

  const errorToast =
    useErrorToast();

  const needsReason =
    status === "suspended";

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t("drivers.status.title", { name: driver.name })}
      description={driver.openShift ? t("drivers.status.onShiftHint") : t("drivers.status.offShiftHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t("drivers.status.confirm")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant={needsReason ? "destructive" : "primary"}
      confirmDisabled={needsReason && !reason.trim()}
      onConfirm={async () => {
        await run.mutateAsync({ id: driver.id, status, reason: reason.trim() || undefined });
        toast.success(t("drivers.status.done", { name: driver.name, status: t(`drivers.availability.${status}`) }));
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        <SegmentedControl
          aria-label={t("drivers.status.new")}
          dir={i18n.dir()}
          value={status}
          onValueChange={(value) => setStatus(value as AvailabilityStatus)}
          options={options.map((value) => ({ value, label: t(`drivers.availability.${value}`) }))}
        />
        {needsReason && (
          <FormField
            id="driver-suspend-reason"
            label={t("drivers.status.reason")}
            description={t("drivers.status.reasonHint")}
            required
          >
            <Textarea
              id="driver-suspend-reason"
              rows={2}
              maxLength={300}
              value={reason}
              autoFocus
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
        )}
      </div>
    </ConfirmDialog>
  );
}

export function ShiftDialog({
  driver,
  onOpenChange,
}: {
  driver: Driver;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const closing =
    Boolean(driver.openShift);

  const [
    branchId,
    setBranchId,
  ] =
    useState(driver.branches.length === 1 ? driver.branches[0]!.id : "");

  const [
    notes,
    setNotes,
  ] =
    useState("");

  const open =
    useOpenShift();

  const close =
    useCloseShift();

  const errorToast =
    useErrorToast();

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={closing ? t("drivers.shift.closeTitle", { name: driver.name }) : t("drivers.shift.openTitle", { name: driver.name })}
      description={closing ? t("drivers.shift.closeHint") : t("drivers.shift.openHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={closing ? t("drivers.shift.close") : t("drivers.shift.open")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={!closing && !branchId}
      onConfirm={async () => {
        if (closing && driver.openShift) {
          await close.mutateAsync({ id: driver.id, shiftId: driver.openShift.id, notes: notes.trim() || undefined });
          toast.success(t("drivers.shift.closed", { name: driver.name }));
        } else {
          await open.mutateAsync({ id: driver.id, branchId, notes: notes.trim() || undefined });
          toast.success(t("drivers.shift.opened", { name: driver.name }));
        }
      }}
      onConfirmError={errorToast}
    >
      <div className="space-y-3">
        {!closing && (
          <FormField
            id="shift-branch"
            label={t("drivers.shift.branch")}
            required
          >
            <Select
              aria-label={t("drivers.shift.branch")}
              dir={i18n.dir()}
              value={branchId}
              onValueChange={setBranchId}
              placeholder={t("drivers.shift.pickBranch")}
              options={driver.branches.map((branch) => ({ value: branch.id, label: branch.name }))}
            />
          </FormField>
        )}
        <FormField
          id="shift-notes"
          label={t("drivers.shift.notes")}
        >
          <Input
            id="shift-notes"
            autoComplete="off"
            maxLength={300}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
        </FormField>
      </div>
    </ConfirmDialog>
  );
}

export function ShiftsSheet({
  driver,
  onOpenChange,
}: {
  driver: Driver;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/delivery",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const shifts =
    useDriverShifts(driver.id);

  const list =
    shifts.data ?? [];

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={t("drivers.shift.historyTitle", { name: driver.name })}
        closeLabel={t("common.close")}
      >
        <SheetBody>
          {shifts.isPending ? (
            <Skeleton className="h-48 w-full" />
          ) : shifts.isError ? (
            <ErrorState
              title={t("drivers.shift.historyError")}
              onRetry={() => {
                void shifts.refetch();
              }}
              retryLabel={t("common.retry")}
            />
          ) : list.length === 0 ? (
            <EmptyState title={t("drivers.shift.historyEmpty")} />
          ) : (
            <ol className="divide-y divide-border">
              {list.map((shift) => (
                <li
                  key={shift.id}
                  className="space-y-0.5 py-3"
                >
                  <p className="flex items-center justify-between gap-3">
                    <span className="font-medium text-fg">{shift.branchName ?? "—"}</span>
                    {shift.isOpen && <span className="type-caption font-semibold text-success">{t("drivers.shift.openNow")}</span>}
                  </p>
                  <p className="type-caption text-fg-muted">
                    <bdi>{formatDateTime(shift.startedAt, locale)}</bdi>
                    {shift.endedAt && (
                      <>
                        {i18n.dir() === "rtl" ? " ← " : " → "}
                        <bdi>{formatDateTime(shift.endedAt, locale)}</bdi>
                      </>
                    )}
                  </p>
                  {shift.notes && <p className="type-caption text-fg-secondary">«{shift.notes}»</p>}
                </li>
              ))}
            </ol>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
