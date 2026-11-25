import {
  useState,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
} from "../../../lib/server-errors";

import {
  notApproverDetails,
  REJECT_REASON_MAX,
  REJECT_REASON_MIN,
} from "../approvals-logic";

import type {
  Decision,
} from "../approvals.api";

import {
  useDecide,
} from "../approvals.queries";

import type {
  ApprovalDocumentType,
} from "../approvals.types";

import {
  useRoleName,
} from "./use-role-name";

/*
 * ==========================================
 * APPROVE / REJECT (APR §3)
 * ==========================================
 *
 * Approve: a note is optional. Reject: the
 * reason is required (the sender reads it);
 * the document goes back to be edited and a
 * new round starts.
 *
 * The server checks who may sign; its answer
 * is put in words (not me — I made it; I
 * already signed a level; not one of this
 * level's signers: who is).
 *
 * Mounted per opening.
 */
export function DecisionDialog({
  documentType,
  documentId,
  documentNumber,
  decision,
  onOpenChange,
}: {
  documentType: ApprovalDocumentType;
  documentId: string;
  documentNumber: string;
  decision: Decision;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const roleName =
    useRoleName();

  const run =
    useDecide(
      documentType,
      documentId,
    );

  const [
    text,
    setText,
  ] =
    useState("");

  const trimmed =
    text.trim();

  const reject =
    decision === "reject";

  const valid =
    !reject ||
    (trimmed.length >= REJECT_REASON_MIN && trimmed.length <= REJECT_REASON_MAX);

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(`decide.${decision}.title`, { number: documentNumber })}
      description={t(`decide.${decision}.description.${documentType}`, { defaultValue: t(`decide.${decision}.description.other`) })}
      cancelLabel={t("decide.cancel")}
      confirmLabel={t(`decide.${decision}.confirm`)}
      confirmLoadingLabel={t("decide.saving")}
      confirmVariant={reject ? "destructive" : "primary"}
      confirmDisabled={!valid}
      onConfirm={async () => {
        await run.mutateAsync({ decision, text: trimmed });

        toast.success(t(`decide.${decision}.success`, { number: documentNumber }));
      }}
      onConfirmError={(error) => {
        const details =
          notApproverDetails(error);

        if (details) {
          const who = [
            ...details.roleCodes.map(roleName),
            ...(details.userIds.length ? [t("decide.namedPeople", { count: details.userIds.length })] : []),
          ];

          toast.error(
            t("decide.notApprover", {
              level: details.levelName ?? "—",
              who: who.join("، ") || "—",
            }),
          );

          return;
        }

        const mapped =
          mapServerError(error);

        toast.error(tErrors(mapped.alert?.messageKey ?? mapped.field?.messageKey ?? "server.GENERIC", mapped.alert?.values));
      }}
    >
      <FormField
        id="approval-decision-text"
        label={reject ? t("decide.reason") : t("decide.note")}
        required={reject}
        description={reject ? t("decide.reasonHint") : t("decide.noteHint")}
      >
        <Textarea
          id="approval-decision-text"
          rows={2}
          maxLength={REJECT_REASON_MAX}
          value={text}
          autoFocus
          onChange={(event) => setText(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}
