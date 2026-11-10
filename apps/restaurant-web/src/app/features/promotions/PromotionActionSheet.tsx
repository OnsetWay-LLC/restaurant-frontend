import {
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  PRM,
  useDeletePromotion,
  useLifecycle,
  useNewVersion,
  type Promotion,
} from "./promotions-common";

import {
  prmErrorCode,
  usePrmErrorToast,
} from "./promotions-errors";

import {
  localToIso,
  pauseProblem,
  publishRetry,
  rejectProblem,
  type LifecycleAction,
} from "./promotions.logic";

/*
 * ==========================================
 * PROMOTION — one lifecycle step (PRM §1)
 * ==========================================
 *
 * Steps with a text (submit note, approval
 * comment, rejection / pause reason, publish
 * dates) open a small sheet; the rest confirm.
 * Publish handles the margin answers: confirm
 * the warning and send again, or explain that a
 * margin override / simulation is needed.
 */
export type SheetAction = Exclude<LifecycleAction, "edit">;

export function PromotionActionSheet({
  promotion,
  action,
  onClose,
}: {
  promotion: Promotion;
  action: SheetAction;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const navigate = useNavigate();
  const showError = usePrmErrorToast();
  const lifecycle = useLifecycle();
  const newVersion = useNewVersion();
  const remove = useDeletePromotion();
  const canOverride = useHeadOfficeCan(PRM.overrideMargin);
  const [text, setText] = useState("");
  const [justification, setJustification] = useState("");
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [tried, setTried] = useState(false);
  const [marginStep, setMarginStep] = useState<"confirm" | "override" | "simulate" | null>(null);
  const [justificationNeeded, setJustificationNeeded] = useState(false);
  const id = promotion.id;
  const done = (key: string) => {
    toast.success(t(key));
    onClose();
  };

  if (action === "resume" || action === "archive" || action === "delete" || action === "newVersion") {
    return (
      <ConfirmDialog
        open
        onOpenChange={() => onClose()}
        title={t(`actions.${action}Title`)}
        description={t(`actions.${action}Hint`)}
        cancelLabel={t("common.cancel")}
        confirmLabel={t(`actions.${action}`)}
        confirmLoadingLabel={t("common.saving")}
        confirmVariant={action === "delete" || action === "archive" ? "destructive" : "primary"}
        onConfirm={async () => {
          if (action === "delete") {
            await remove.mutateAsync(id);
            toast.success(t("actions.deleted"));
            navigate("/promotions");
            return;
          }

          if (action === "newVersion") {
            const created = await newVersion.mutateAsync(id);

            toast.success(t("actions.versionCreated"));
            navigate(created?.id ? `/promotions/${created.id}/edit` : `/promotions/${id}`);
            return;
          }

          await lifecycle.mutateAsync({ id, action });
          done(`actions.${action}Done`);
        }}
        onConfirmError={showError}
      />
    );
  }

  const problem = action === "reject" ? rejectProblem(text) : action === "pause" ? pauseProblem(text) : text.length > (action === "submit" ? 500 : 1000) ? "errors.tooLong" : null;
  const justificationProblem = justificationNeeded && justification.trim().length < 3 ? "errors.justification" : justification.length > 1000 ? "errors.tooLong" : null;
  const blocked = marginStep === "simulate" || (marginStep === "override" && !canOverride);

  const submit = async () => {
    setTried(true);

    if (problem || justificationProblem || blocked) return;

    const note = text.trim();
    let body: Record<string, unknown> = {};

    if (action === "submit") body = note ? { note } : {};
    if (action === "approve") body = note ? { comment: note } : {};
    if (action === "approveFinance") body = { ...(note ? { comment: note } : {}), ...(justification.trim() ? { finance_justification_note: justification.trim() } : {}) };
    if (action === "reject" || action === "pause") body = { reason: note };
    if (action === "publish") {
      const starts = localToIso(startsAt);
      const ends = localToIso(endsAt);

      body = { ...(starts ? { starts_at: starts } : {}), ...(ends ? { ends_at: ends } : {}), ...(marginStep ? { confirm_margin_warning: true } : {}) };
    }

    try {
      await lifecycle.mutateAsync({ id, action: action === "approveFinance" ? "approve-finance" : action, body });
      done(`actions.${action}Done`);
    } catch (error) {
      const code = prmErrorCode(error);
      const retry = action === "publish" ? publishRetry(code) : null;

      if (retry) {
        setMarginStep(retry);
        return;
      }

      if (code === "PRM_FINANCE_JUSTIFICATION_REQUIRED") {
        setJustificationNeeded(true);
        return;
      }

      showError(error);
    }
  };

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(`actions.${action}Title`)}
      description={t(`actions.${action}Hint`)}
      submitLabel={marginStep === "confirm" ? t("actions.publishAnyway") : t(`actions.${action}`)}
      submitVariant={action === "reject" || action === "pause" ? "destructive" : "primary"}
      submitDisabled={blocked}
      isSubmitting={lifecycle.isPending}
      isDirty={Boolean(text || justification || startsAt || endsAt)}
      onSubmit={submit}
    >
      {marginStep === "confirm" && <InfoBanner tone="warning" title={t("actions.marginWarning")} description={t("actions.marginWarningHint")} />}
      {marginStep === "override" && <InfoBanner tone={canOverride ? "warning" : "danger"} title={t("actions.marginOverride")} description={canOverride ? t("actions.marginOverrideCan") : t("actions.marginOverrideCannot")} />}
      {marginStep === "simulate" && <InfoBanner tone="danger" title={t("actions.simulationNeeded")} description={t("actions.simulationNeededHint")} />}

      {action === "publish" ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="prm-pub-start" label={t("actions.startsAt")} description={t("actions.startsAtHint")}>
            <Input id="prm-pub-start" type="datetime-local" dir="ltr" value={startsAt} onChange={(event) => setStartsAt(event.target.value)} />
          </FormField>
          <FormField id="prm-pub-end" label={t("actions.endsAt")}>
            <Input id="prm-pub-end" type="datetime-local" dir="ltr" value={endsAt} onChange={(event) => setEndsAt(event.target.value)} />
          </FormField>
        </div>
      ) : (
        <FormField
          id="prm-action-text"
          label={t(action === "reject" || action === "pause" ? "actions.reason" : action === "submit" ? "actions.note" : "actions.comment")}
          required={action === "reject" || action === "pause"}
          error={tried && problem ? t(problem) : undefined}
        >
          <Textarea id="prm-action-text" rows={3} maxLength={action === "pause" ? 300 : action === "submit" || action === "reject" ? 500 : 1000} value={text} onChange={(event) => setText(event.target.value)} />
        </FormField>
      )}

      {action === "approveFinance" && (
        <FormField id="prm-justification" label={t("actions.justification")} description={t("actions.justificationHint")} required={justificationNeeded} error={tried && justificationProblem ? t(justificationProblem) : undefined}>
          <Textarea id="prm-justification" rows={3} maxLength={1000} value={justification} onChange={(event) => setJustification(event.target.value)} />
        </FormField>
      )}
    </FormSheet>
  );
}
