import {
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
} from "@onsetway/ui";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useLedger,
  useMyLedger,
} from "../leaves.queries";

import {
  LedgerList,
} from "./leave-ui";

const LEDGER_LIMIT = 100;

/*
 * ==========================================
 * BALANCE HISTORY
 * ==========================================
 *
 * GET /attendance/me/leave-ledger (mine) or
 * GET /attendance/leave-ledger?employee_id
 * (att.leave_ledger.view): every move of the
 * balance this year — allocation, leave
 * taken, salary deductions, reversals — and
 * what was left after it.
 */
export function LedgerSheet({
  year,
  employeeId,
  title,
  onOpenChange,
}: {
  year: number;
  employeeId?: string;
  title?: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const mine =
    useMyLedger({ year, page: 1, limit: LEDGER_LIMIT }, !employeeId);

  const theirs =
    useLedger({ employeeId, year, page: 1, limit: LEDGER_LIMIT }, Boolean(employeeId));

  const query =
    employeeId ? theirs : mine;

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={title ?? t("ledger.title")}
        description={t("ledger.description", { year })}
        closeLabel={t("ledger.close")}
      >
        <SheetBody>
          {query.isPending ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <LedgerList lines={query.data?.items ?? []} />
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
