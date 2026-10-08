import {
  useState,
  type ReactNode,
} from "react";

import {
  Coffee,
  LogIn,
  LogOut,
  Undo2,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Input,
  StatusBadge,
  Textarea,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import type {
  DecisionStatus,
  PunchDirection,
  SummaryFlag,
} from "../attendance.types";

/*
 * ==========================================
 * ATTENDANCE — SHARED BITS
 * ==========================================
 */

const DIRECTION_ICON: Record<PunchDirection, ReactNode> = {
  check_in: <LogIn aria-hidden="true" />,
  check_out: <LogOut aria-hidden="true" />,
  break_start: <Coffee aria-hidden="true" />,
  break_end: <Undo2 aria-hidden="true" />,
};

const DIRECTION_TONE: Record<PunchDirection, StatusBadgeStatus> = {
  check_in: "success",
  check_out: "info",
  break_start: "warning",
  break_end: "pending",
};

export function DirectionBadge({
  direction,
}: {
  direction: PunchDirection;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  return (
    <StatusBadge
      status={DIRECTION_TONE[direction]}
      icon={DIRECTION_ICON[direction]}
    >
      {t(`directions.${direction}`)}
    </StatusBadge>
  );
}

const DECISION_TONE: Record<DecisionStatus, StatusBadgeStatus> = {
  pending_approval: "pending",
  approved: "success",
  rejected: "error",
};

export function DecisionBadge({
  status,
}: {
  status: DecisionStatus;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  return (
    <StatusBadge status={DECISION_TONE[status]}>
      {t(`decisions.${status}`)}
    </StatusBadge>
  );
}

export function FlagBadges({
  flags,
}: {
  flags: readonly SummaryFlag[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  return (
    <>
      {flags.map((flag) => (
        <StatusBadge
          key={flag}
          status={flag === "absent" || flag === "missing_check_out" ? "error" : "warning"}
        >
          {t(`flags.${flag}`)}
        </StatusBadge>
      ))}
    </>
  );
}

/*
 * Reject with a required reason (corrections,
 * overtime, swaps). onConfirm throws to keep
 * the dialog open.
 */
export function RejectDialog({
  title,
  description,
  onReject,
  onError,
  onOpenChange,
}: {
  title: ReactNode;
  description: ReactNode;
  onReject: (reason: string) => Promise<void>;
  onError: (error: unknown) => void;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const [
    reason,
    setReason,
  ] =
    useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      cancelLabel={t("reject.cancel")}
      confirmLabel={t("reject.confirm")}
      confirmVariant="destructive"
      confirmDisabled={!reason.trim()}
      onConfirm={() => onReject(reason.trim())}
      onConfirmError={onError}
    >
      <FormField
        id="reject-reason"
        label={t("reject.reason")}
        required
      >
        <Textarea
          id="reject-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) =>
            setReason(event.target.value)
          }
        />
      </FormField>
    </ConfirmDialog>
  );
}

/*
 * From / to days (≤ 62 days on the server).
 */
export function DayRangeFields({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (range: { from: string; to: string }) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  return (
    <>
      <FormField
        id="range-from"
        label={t("filters.from")}
        className="gap-1"
      >
        <Input
          id="range-from"
          type="date"
          value={from}
          max={to}
          onChange={(event) =>
            event.target.value &&
            onChange({
              from: event.target.value,
              to,
            })
          }
        />
      </FormField>
      <FormField
        id="range-to"
        label={t("filters.to")}
        className="gap-1"
      >
        <Input
          id="range-to"
          type="date"
          value={to}
          min={from}
          onChange={(event) =>
            event.target.value &&
            onChange({
              from,
              to: event.target.value,
            })
          }
        />
      </FormField>
    </>
  );
}
