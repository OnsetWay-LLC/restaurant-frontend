import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useBranchContext,
} from "../../../branch/branch-context";

/*
 * ==========================================
 * PRODUCTION / QUALITY — SHARED HOOKS
 * ==========================================
 */
/*
 * The picked branch when it's one branch (a
 * form's default).
 */
export function useCurrentBranchId(): string {
  const {
    selectedBranchId,
  } =
    useBranchContext();

  return selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : "";
}

export function useBranchName(): (id: string | null | undefined) => string {
  const {
    branches,
  } =
    useBranchContext();

  return (id) => (id ? (branches.find((row) => row.id === id)?.name ?? "") : "");
}

/*
 * Runs a write; says "done" or shows the
 * server's reason.
 */
export function useRun() {
  const { t } = useTranslation("restaurant/production");
  const showError = useErrorToast();

  return async (work: () => Promise<unknown>, done?: string) => {
    try {
      await work();
      toast.success(done ?? t("kit.done"));

      return true;
    } catch (error) {
      showError(error);

      return false;
    }
  };
}
