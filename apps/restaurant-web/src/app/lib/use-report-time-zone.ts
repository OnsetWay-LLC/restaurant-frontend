import {
  useBranchContext,
} from "../branch/branch-context";

/*
 * The zone a printed report's issue time is
 * written in: the document's branch, else the
 * branch picked in the top bar, else this
 * device's (undefined).
 */
export function useReportTimeZones(): (branchId?: string | null) => string | undefined {
  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const zoneOf = (id: string | null | undefined) =>
    id ? branches.find((branch) => branch.id === id)?.timezoneCode || undefined : undefined;

  return (branchId) => zoneOf(branchId) ?? zoneOf(selectedBranchId);
}

export function useReportTimeZone(branchId?: string | null): string | undefined {
  return useReportTimeZones()(branchId);
}
