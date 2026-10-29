import {
  useState,
} from "react";

import {
  Info,
} from "lucide-react";

import {
  Controller,
  useWatch,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FileDropzone,
  FormField,
  InfoBanner,
  Input,
  Select,
  toast,
} from "@onsetway/ui";

import {
  fieldErrorText,
  useServerForm,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  exemptionFileError,
  exemptionFormSchema,
  type ExemptionFormValues,
} from "../tax-logic";

import {
  useCreateExemption,
  useExemptionReasons,
  useUploadExemptionFile,
} from "../tax.queries";

import type {
  Exemption,
  ExemptionReason,
} from "../tax.types";

/*
 * ==========================================
 * ASK FOR A TAX-FREE INVOICE (§13)
 * ==========================================
 *
 * The exempt body (embassy, charity…), its
 * certificate number (when the reason needs
 * one), the tax to waive (the preview's sales
 * tax) and the certificate photo when the
 * reason asks for it. The server decides:
 * up to the branch's limit → approved at once;
 * above it → a manager approves (unless I may
 * approve myself).
 *
 * Mounted per opening; the form waits for the
 * reasons (they decide what's required).
 */
interface ExemptionRequestSheetProps {
  preset?: { branchId?: string; taxAmount?: string };
  onOpenChange: (open: boolean) => void;
  onCreated?: (exemption: Exemption) => void;
}

export function ExemptionRequestSheet(props: ExemptionRequestSheetProps) {
  const reasons =
    useExemptionReasons(false);

  if (reasons.isPending) {
    return null;
  }

  return (
    <RequestForm
      {...props}
      reasons={(reasons.data ?? []).filter((reason) => reason.isActive)}
    />
  );
}

function RequestForm({
  preset,
  onOpenChange,
  onCreated,
  reasons: active,
}: ExemptionRequestSheetProps & { reasons: ExemptionReason[] }) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const create =
    useCreateExemption();

  const upload =
    useUploadExemptionFile();

  const [
    file,
    setFile,
  ] =
    useState<File | null>(null);

  const [
    fileError,
    setFileError,
  ] =
    useState<string | null>(null);

  const defaultBranch =
    preset?.branchId || (branches.some((branch) => branch.id === selectedBranchId) ? selectedBranchId! : branches[0]?.id ?? "");

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<ExemptionFormValues>({
      schema: exemptionFormSchema(active),
      defaultValues: {
        branchId: defaultBranch,
        reasonCode: "",
        entityName: "",
        certificateNo: "",
        notes: "",
        taxAmount: preset?.taxAmount ?? "",
      },
      fieldCodes: {
        EXEMPTION_REASON_NOT_FOUND: "reasonCode",
        EXEMPTION_CERTIFICATE_REQUIRED: "certificateNo",
        BRANCH_NOT_FOUND: "branchId",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const reasonCode =
    useWatch({ control: form.control, name: "reasonCode" });

  const reason =
    active.find((entry) => entry.code === reasonCode) ?? null;

  const onSubmit =
    submit(async (values) => {
      if (reason?.requiresAttachment && !file) {
        setFileError(t("exemptions.form.fileRequired"));

        return;
      }

      let exemption = await create.mutateAsync({
        branch_id: values.branchId,
        reason_code: values.reasonCode,
        entity_name: values.entityName.trim(),
        ...(values.certificateNo.trim() ? { certificate_no: values.certificateNo.trim() } : {}),
        ...(values.notes.trim() ? { notes: values.notes.trim() } : {}),
        tax_amount: Number(values.taxAmount.replace(",", ".")),
      });

      if (file) {
        try {
          exemption = await upload.mutateAsync({ id: exemption.id, file });
        } catch {
          // the request exists; the photo can be attached from its page
          toast.error(t("exemptions.form.uploadFailed"));
        }
      }

      toast.success(exemption.status === "approved" ? t("exemptions.form.approvedNow") : t("exemptions.form.sentForApproval"));
      onCreated?.(exemption);
      onOpenChange(false);
    });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("exemptions.form.title")}
      description={t("exemptions.form.description")}
      submitLabel={t("exemptions.form.submit")}
      isSubmitting={isSubmitting}
      isDirty={isDirty || Boolean(file)}
      alert={alert}
      onSubmit={onSubmit}
      size="md"
    >
      {active.length === 0 && (
        <InfoBanner
          tone="warning"
          icon={<Info />}
          title={t("exemptions.form.noReasons")}
        />
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="branchId"
          render={({ field }) => (
            <FormField
              id="exemption-branch"
              label={t("exemptions.fields.branch")}
              required
              error={fieldErrorText(errors.branchId, t)}
            >
              <Select
                aria-label={t("exemptions.fields.branch")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                disabled={Boolean(preset?.branchId)}
                isInvalid={Boolean(errors.branchId)}
                options={branches.map((branch) => ({ value: branch.id, label: branch.name }))}
              />
            </FormField>
          )}
        />
        <Controller
          control={form.control}
          name="reasonCode"
          render={({ field }) => (
            <FormField
              id="exemption-reason"
              label={t("exemptions.fields.reason")}
              required
              error={fieldErrorText(errors.reasonCode, t)}
            >
              <Select
                aria-label={t("exemptions.fields.reason")}
                dir={i18n.dir()}
                value={field.value}
                onValueChange={field.onChange}
                placeholder={t("exemptions.form.pickReason")}
                isInvalid={Boolean(errors.reasonCode)}
                options={active.map((entry) => ({ value: entry.code, label: entry.name }))}
              />
            </FormField>
          )}
        />
      </div>

      <FormField
        id="exemption-entity"
        label={t("exemptions.fields.entity")}
        required
        error={fieldErrorText(errors.entityName, t)}
      >
        <Input
          id="exemption-entity"
          autoComplete="off"
          maxLength={200}
          placeholder={t("exemptions.form.entityPlaceholder")}
          isInvalid={Boolean(errors.entityName)}
          {...form.register("entityName")}
        />
      </FormField>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="exemption-certificate"
          label={t("exemptions.fields.certificate")}
          required={Boolean(reason?.requiresCertificate)}
          error={fieldErrorText(errors.certificateNo, t)}
        >
          <Input
            id="exemption-certificate"
            dir="ltr"
            autoComplete="off"
            maxLength={100}
            isInvalid={Boolean(errors.certificateNo)}
            {...form.register("certificateNo")}
          />
        </FormField>
        <FormField
          id="exemption-amount"
          label={t("exemptions.fields.taxAmount")}
          description={t("exemptions.form.taxAmountHint")}
          required
          error={fieldErrorText(errors.taxAmount, t)}
        >
          <Input
            id="exemption-amount"
            dir="ltr"
            inputMode="decimal"
            autoComplete="off"
            isInvalid={Boolean(errors.taxAmount)}
            {...form.register("taxAmount")}
          />
        </FormField>
      </div>

      <FormField
        id="exemption-notes"
        label={t("exemptions.fields.notes")}
        error={fieldErrorText(errors.notes, t)}
      >
        <Input
          id="exemption-notes"
          autoComplete="off"
          maxLength={500}
          isInvalid={Boolean(errors.notes)}
          {...form.register("notes")}
        />
      </FormField>

      {(reason?.requiresAttachment || file) && (
        <FileDropzone
          id="exemption-file"
          file={file}
          onFileChange={(next) => {
            const problem = exemptionFileError(next);

            setFileError(problem ? t(`exemptions.form.file.${problem}`) : null);
            setFile(problem ? null : next);
          }}
          accept="application/pdf,image/jpeg,image/png"
          title={reason?.requiresAttachment ? t("exemptions.form.fileTitleRequired") : t("exemptions.form.fileTitle")}
          hint={t("exemptions.form.fileHint")}
          removeLabel={t("exemptions.form.fileRemove")}
          error={fileError}
          locale={i18n.resolvedLanguage}
        />
      )}
    </FormSheet>
  );
}
