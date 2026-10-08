import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

/*
 * Branch zone + weekday names moved to
 * @onsetway/self-service (shared with «My
 * account»).
 */
export {
  useBranchZone,
  useDayNames,
} from "@onsetway/self-service";

/*
 * One real branch for screens that work on a
 * single branch (settings, schedule, new
 * template): the one asked for, else the
 * header's (unless "All branches"), else the
 * first one.
 */
export function useOneBranch(asked: string | null | undefined): string {
  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  return (
    asked ||
    (selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : "") ||
    branches[0]?.id ||
    ""
  );
}
