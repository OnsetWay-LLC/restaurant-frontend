import {
  createContext,
  useCallback,
  useContext,
} from "react";

import type {
  Approval,
} from "./pos-api";

import {
  ApprovalCancelled,
  errorCode,
  errorMessage,
} from "./pos-errors";

import {
  approvalPermissionFor,
  isApproverRetry,
} from "./pos-logic";

/*
 * ==========================================
 * MANAGER APPROVAL — the shared flow
 * ==========================================
 *
 * Run the action; when the server answers
 * "approval required", ask for a manager PIN
 * or remote code and send the SAME request
 * again with approver_pin (§10.3). A wrong
 * PIN asks again; closing the dialog stops.
 */
export type AskApproval = (permission: string, error?: string) => Promise<Approval | null>;

export const ApprovalContext = createContext<AskApproval | null>(null);

export function useApproval() {
  const ask = useContext(ApprovalContext);

  return useCallback(
    async <T>(run: (approval?: Approval) => Promise<T>): Promise<T> => {
      try {
        return await run();
      } catch (first) {
        const permission = approvalPermissionFor(errorCode(first));

        if (!permission || !ask) {
          throw first;
        }

        let approval = await ask(permission);

        while (approval) {
          try {
            return await run(approval);
          } catch (again) {
            if (!isApproverRetry(errorCode(again))) {
              throw again;
            }

            approval = await ask(permission, errorMessage(again));
          }
        }

        throw new ApprovalCancelled();
      }
    },
    [ask],
  );
}
