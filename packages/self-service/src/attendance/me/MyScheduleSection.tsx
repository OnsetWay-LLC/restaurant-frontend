import {
  useState,
} from "react";

import {
  ArrowLeftRight,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "@onsetway/ui";

import type {
  MeToday,
  ShiftAssignment,
} from "../attendance.types";

import {
  HR,
} from "../../self-permissions";

import {
  RequestSwapSheet,
} from "../../swaps/components/RequestSwapSheet";

import {
  canOfferShift,
} from "../../swaps/swap-logic";

import {
  MyShiftsSection,
} from "./MyShiftsSection";

/*
 * ==========================================
 * MY SCHEDULE («My account» tab)
 * ==========================================
 *
 * The next 14 days; "Ask to swap" on a shift
 * that hasn't started (hr.shift_swap.create,
 * v1.2 §4) opens the swap request.
 */
export function MyScheduleSection({
  today,
}: {
  today: MeToday;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/attendance",
    );

  const canSwap =
    useCan(HR.swapCreate);

  const [
    swapping,
    setSwapping,
  ] =
    useState<ShiftAssignment | null>(null);

  return (
    <>
      <MyShiftsSection
        employeeId={today.employee.id}
        branchId={today.employee.branchId}
        action={
          canSwap
            ? (shift) =>
                canOfferShift(shift.startAt) ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setSwapping(shift)
                    }
                  >
                    <ArrowLeftRight
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("swaps.ask")}
                  </Button>
                ) : null
            : undefined
        }
      />

      {swapping && (
        <RequestSwapSheet
          shift={swapping}
          myEmployeeId={today.employee.id}
          onOpenChange={(open) => {
            if (!open) {
              setSwapping(null);
            }
          }}
        />
      )}
    </>
  );
}
