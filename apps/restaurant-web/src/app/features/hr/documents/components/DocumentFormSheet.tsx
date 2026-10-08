import {
  useState,
} from "react";

import {
  Controller,
} from "react-hook-form";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FileDropzone,
  FormField,
  Input,
  Select,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useServerForm,
} from "../../../../lib/use-server-form";

import {
  FormSheet,
} from "../../../../templates/FormSheet";

import {
  fieldErrorText,
} from "../../../security/users/components/field-error";

import {
  buildDocumentPatch,
  DOCUMENT_FILE_ACCEPT,
  documentFormSchema,
  documentToForm,
  toDocumentFormData,
  validateDocumentFile,
  type DocumentFormValues,
} from "../document-logic";

import {
  useCreateDocument,
  useReplaceDocumentFile,
  useUpdateDocument,
} from "../documents.queries";

import {
  DOCUMENT_TYPES,
  type EmployeeDocument,
} from "../documents.types";

/*
 * ==========================================
 * ADD / EDIT A DOCUMENT
 * ==========================================
 *
 * POST  /hr/employees/:id/documents  (multipart, with the file)
 * PATCH /hr/documents/:id            (JSON, only what changed)
 * POST  /hr/documents/:id/file       (mode "file": attach / replace)
 *
 * Type, number, issue and expiry dates (expiry
 * not before issue), notes, and the file
 * (PDF / JPG / PNG, up to 10 MB — checked
 * here before sending).
 *
 * Mounted per opening.
 */
export function DocumentFormSheet({
  employeeId,
  document,
  mode = "details",
  onOpenChange,
}: {
  employeeId: string;
  document: EmployeeDocument | null;
  mode?: "details" | "file";
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const create =
    useCreateDocument(employeeId);

  const update =
    useUpdateDocument();

  const replace =
    useReplaceDocumentFile();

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

  const {
    form,
    alert,
    submit,
  } =
    useServerForm<DocumentFormValues>({
      schema:
        documentFormSchema,
      defaultValues:
        documentToForm(document),
      fieldCodes: {
        INVALID_DOCUMENT_DATES:
          "expiryDate",
      },
    });

  const {
    errors,
    isSubmitting,
    isDirty,
  } =
    form.formState;

  const onlyFile =
    mode === "file" &&
    document !== null;

  const onSubmit =
    submit(
      async (values) => {
        const problem =
          validateDocumentFile(file);

        if (problem || (onlyFile && !file)) {
          setFileError(
            problem ??
              "documents.form.fileRequired",
          );

          return;
        }

        if (onlyFile && file) {
          await replace.mutateAsync({
            documentId: document.id,
            file,
          });
        } else if (document) {
          const patch =
            buildDocumentPatch(
              document,
              values,
            );

          if (Object.keys(patch).length > 0) {
            await update.mutateAsync({
              documentId: document.id,
              body: patch,
            });
          }
        } else {
          await create.mutateAsync(
            toDocumentFormData(
              values,
              file,
            ),
          );
        }

        toast.success(
          t(
            onlyFile
              ? "documents.form.fileSaved"
              : document
                ? "documents.form.updated"
                : "documents.form.created",
            {
              type: t(
                `documents.types.${values.type}`,
              ),
            },
          ),
        );

        onOpenChange(false);
      },
    );

  const dropzone = (
    <FormField
      id="document-file"
      label={t("documents.fields.file")}
      required={onlyFile}
      description={
        onlyFile && document.file
          ? t("documents.form.replaceHint", {
              name: document.file.name,
            })
          : undefined
      }
    >
      <FileDropzone
        id="document-file"
        file={file}
        onFileChange={(next) => {
          setFile(next);
          setFileError(
            validateDocumentFile(next),
          );
        }}
        accept={DOCUMENT_FILE_ACCEPT}
        title={t("documents.form.drop")}
        hint={t("documents.form.fileHint")}
        removeLabel={t("documents.form.removeFile")}
        error={
          fileError
            ? t(fileError)
            : undefined
        }
        locale={i18n.resolvedLanguage}
      />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(
        onlyFile
          ? document.file
            ? "documents.form.replaceTitle"
            : "documents.form.attachTitle"
          : document
            ? "documents.form.editTitle"
            : "documents.form.newTitle",
      )}
      description={t(
        "documents.form.description",
      )}
      submitLabel={t(
        onlyFile
          ? "documents.form.uploadFile"
          : document
            ? "documents.form.save"
            : "documents.form.create",
      )}
      isSubmitting={isSubmitting}
      isDirty={isDirty || file !== null}
      alert={alert}
      onSubmit={onSubmit}
      size="sm"
    >
      {onlyFile ? (
        dropzone
      ) : (
        <>
          <Controller
            control={form.control}
            name="type"
            render={({ field }) => (
              <FormField
                id="document-type"
                label={t("documents.fields.type")}
                required
              >
                <Select
                  aria-label={t(
                    "documents.fields.type",
                  )}
                  dir={i18n.dir()}
                  value={field.value}
                  onValueChange={(next) =>
                    field.onChange(next)
                  }
                  options={DOCUMENT_TYPES.map(
                    (type) => ({
                      value: type,
                      label: t(
                        `documents.types.${type}`,
                      ),
                    }),
                  )}
                />
              </FormField>
            )}
          />

          <FormField
            id="document-number"
            label={t("documents.fields.number")}
            error={fieldErrorText(
              errors.number,
              t,
            )}
          >
            <Input
              id="document-number"
              dir="ltr"
              maxLength={100}
              isInvalid={Boolean(
                errors.number,
              )}
              {...form.register(
                "number",
              )}
            />
          </FormField>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              id="document-issue"
              label={t("documents.fields.issueDate")}
              error={fieldErrorText(
                errors.issueDate,
                t,
              )}
            >
              <Input
                id="document-issue"
                type="date"
                isInvalid={Boolean(
                  errors.issueDate,
                )}
                {...form.register(
                  "issueDate",
                )}
              />
            </FormField>

            <FormField
              id="document-expiry"
              label={t("documents.fields.expiryDate")}
              description={t(
                "documents.form.expiryHint",
              )}
              error={fieldErrorText(
                errors.expiryDate,
                t,
              )}
            >
              <Input
                id="document-expiry"
                type="date"
                isInvalid={Boolean(
                  errors.expiryDate,
                )}
                {...form.register(
                  "expiryDate",
                )}
              />
            </FormField>
          </div>

          <FormField
            id="document-notes"
            label={t("documents.fields.notes")}
            error={fieldErrorText(
              errors.notes,
              t,
            )}
          >
            <Textarea
              id="document-notes"
              rows={3}
              maxLength={1000}
              isInvalid={Boolean(
                errors.notes,
              )}
              {...form.register(
                "notes",
              )}
            />
          </FormField>

          {!document && dropzone}
        </>
      )}
    </FormSheet>
  );
}
