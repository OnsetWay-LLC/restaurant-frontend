import {
  Building2,
  Coins,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useMoney,
} from "../../../../lib/money";

import {
  useRoleName,
} from "../../../approvals/components/use-role-name";

import {
  isolate,
} from "../../inventory-format";

import type {
  Transfer,
} from "../transfers.types";

/*
 * ==========================================
 * ESTIMATED VALUE + PARENT-BRANCH APPROVAL
 * ==========================================
 *
 * W4 §1: the request's value estimated when
 * it was submitted (it picks which approval
 * levels apply) and, between two branches,
 * the parent-branch roles that sign too.
 * Nothing before submit.
 */
export function TransferValueNote({
  transfer,
}: {
  transfer: Transfer;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const money =
    useMoney();

  const roleName =
    useRoleName(
      transfer.parentApprovalRoles.length > 0,
    );

  if (
    transfer.estimatedValue === null &&
    transfer.parentApprovalRoles.length === 0
  ) {
    return null;
  }

  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 rounded-card border border-border bg-surface px-4 py-2.5 type-body-sm text-fg">
      {transfer.estimatedValue !== null && (
        <span className="inline-flex items-center gap-1.5">
          <Coins
            aria-hidden="true"
            className="size-4 text-fg-muted"
          />
          {t("transferAdmin.estimatedValue", {
            amount: isolate(
              `${money.format(transfer.estimatedValue)} ${money.currency ?? ""}`.trim(),
            ),
          })}
        </span>
      )}
      {transfer.parentApprovalRoles.length > 0 && (
        <span className="inline-flex items-center gap-1.5">
          <Building2
            aria-hidden="true"
            className="size-4 text-fg-muted"
          />
          {t("transferAdmin.parentApproval", {
            roles: transfer.parentApprovalRoles
              .map(roleName)
              .join("، "),
          })}
        </span>
      )}
    </div>
  );
}
