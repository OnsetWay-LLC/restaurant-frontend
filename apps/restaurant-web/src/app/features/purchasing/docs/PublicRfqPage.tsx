import {
  useState,
  useEffect,
} from "react";

import {
  CircleCheck,
  FileQuestion,
  FileText,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDate,
  SUPPORTED_LANGUAGES,
  changeAppLanguage,
  i18n,
  isSupportedLanguage,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FileDropzone,
  formatFileSize,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  LanguageSwitcher,
  Skeleton,
  toast,
  Textarea,
} from "@onsetway/ui";

import {
  fmtQty,
} from "./doc-common";

import {
  ATTACHMENT_ACCEPT,
  ATTACHMENT_MAX_FILES,
  attachmentProblem,
  quoteBody,
  useAnswerPublicRfq,
  useDeleteRfqFile,
  usePublicRfq,
  useUploadRfqFile,
  type PublicRfq,
  type RfqAttachment,
  type QuoteValues,
} from "./rfqs";

const SUPPLIER_LANGUAGE_KEY =
  "onsetway:rfq:supplier-language";

function readSupplierLanguage(): string | null {
  try {
    return window.localStorage.getItem(SUPPLIER_LANGUAGE_KEY);
  } catch {
    return null;
  }
}

function rememberSupplierLanguage(language: string) {
  try {
    window.localStorage.setItem(SUPPLIER_LANGUAGE_KEY, language);
  } catch {
    /* private mode: the choice lasts this visit */
  }
}

/*
 * ==========================================
 * THE SUPPLIER'S REPLY — /rfq-responses/:token
 * ==========================================
 *
 * PUR v1.1 §5.12. No sign-in: the token in the
 * emailed link is the key. Replying again
 * replaces the earlier answer.
 */
export function PublicRfqPage() {
  const {
    token = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const query =
    usePublicRfq(token);

  /*
   * The supplier reads the page in any of the
   * nine languages. First visit: the language
   * the email was sent in, when the server says.
   */
  const asked =
    query.data?.language;

  useEffect(() => {
    if (asked && isSupportedLanguage(asked) && !readSupplierLanguage()) {
      void changeAppLanguage("restaurant", asked);
    }
  }, [asked]);

  const code =
    query.isError ? toApiError(query.error).code : null;

  return (
    <main
      dir={i18n.dir()}
      className="mx-auto min-h-dvh max-w-3xl space-y-5 bg-canvas p-4 sm:p-8"
    >
      <div className="flex justify-end">
        <div className="w-[10rem]">
          <LanguageSwitcher
            languages={SUPPORTED_LANGUAGES.map((language) => ({ value: language.code, label: language.nativeName }))}
            value={i18n.resolvedLanguage ?? "en"}
            dir={i18n.dir()}
            ariaLabel={tCommon("composite.language")}
            placeholder={tCommon("composite.chooseLanguage")}
            onValueChange={(next) => {
              if (!isSupportedLanguage(next)) return;

              rememberSupplierLanguage(next);
              void changeAppLanguage("restaurant", next);
            }}
            size="sm"
            showIcon
          />
        </div>
      </div>
      {query.isPending ? (
        <Skeleton className="h-96 rounded-card" />
      ) : query.isError || !query.data ? (
        <EmptyState
          icon={
            <FileQuestion
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t(code === "RFQ_LINK_EXPIRED" ? "public.expired" : code === "RFQ_LINK_INVALID" ? "public.invalid" : "public.failed")}
          description={t("public.askRestaurant")}
        />
      ) : (
        <Answer
          key={query.dataUpdatedAt}
          token={token}
          rfq={query.data}
        />
      )}
    </main>
  );
}

function Answer({
  token,
  rfq,
}: {
  token: string;
  rfq: PublicRfq;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const answer =
    useAnswerPublicRfq(token);

  const showError =
    useErrorToast();

  const earlier =
    (id: string) => rfq.my_quote?.lines.find((line) => line.rfq_line_id === id);

  const [
    values,
    setValues,
  ] =
    useState<QuoteValues>({
      valid_until: rfq.my_quote?.valid_until ?? "",
      payment_terms_days: rfq.my_quote?.payment_terms_days === null || rfq.my_quote?.payment_terms_days === undefined ? "" : String(rfq.my_quote.payment_terms_days),
      notes: rfq.my_quote?.notes ?? "",
      total_amount: rfq.my_quote?.total_amount ? String(Number(rfq.my_quote.total_amount)) : "",
      lines: rfq.lines.map((line) => {
        const before = earlier(line.rfq_line_id);

        return {
          rfq_line_id: line.rfq_line_id,
          unit_price: before ? String(Number(before.unit_price)) : "",
          tax_group_code: before?.tax_group_code ?? "",
          lead_time_days: before?.lead_time_days === null || before?.lead_time_days === undefined ? "" : String(before.lead_time_days),
        };
      }),
    });

  const [
    sent,
    setSent,
  ] =
    useState(false);

  /*
   * Files go up the moment they're picked
   * (2026-11-16): kept here, not refetched, so
   * the typed prices stay.
   */
  const [
    files,
    setFiles,
  ] =
    useState<RfqAttachment[]>(rfq.my_attachments ?? []);

  const [
    fileError,
    setFileError,
  ] =
    useState<string | null>(null);

  const upload =
    useUploadRfqFile(token);

  const remove =
    useDeleteRfqFile(token);

  const fileErrorKey: Record<string, string> = {
    type: "public.files.badType",
    size: "public.files.tooLarge",
    limit: "public.files.tooMany",
    FILE_TYPE_NOT_ALLOWED: "public.files.badType",
    FILE_TOO_LARGE: "public.files.tooLarge",
    RFQ_ATTACHMENT_LIMIT: "public.files.tooMany",
  };

  const pickFile =
    (file: File | null) => {
      if (!file) return;

      const problem = attachmentProblem(file, files.length);

      if (problem) {
        setFileError(t(fileErrorKey[problem] ?? "public.files.badType", { count: ATTACHMENT_MAX_FILES }));

        return;
      }

      setFileError(null);
      upload
        .mutateAsync(file)
        .then((added) => setFiles((current) => [...current, added]))
        .catch((error) => {
          const known = fileErrorKey[toApiError(error).code ?? ""];

          if (known) {
            setFileError(t(known, { count: ATTACHMENT_MAX_FILES }));

            return;
          }

          showError(error);
        });
    };

  const body =
    quoteBody(values, { taxOptional: true, hasFiles: files.length > 0 });

  const setLine =
    (index: number, patch: Partial<QuoteValues["lines"][number]>) =>
      setValues((current) => ({ ...current, lines: current.lines.map((line, at) => (at === index ? { ...line, ...patch } : line)) }));

  return (
    <>
      <header className="space-y-1">
        <p className="type-body-sm text-fg-secondary"><bdi>{rfq.restaurant_name}</bdi></p>
        <h1 className="type-title font-semibold text-fg">{t("public.title", { number: rfq.rfq_number })}</h1>
        <p className="type-body-sm text-fg-secondary">{t("public.to", { name: rfq.supplier_name })}</p>
        {rfq.deadline && <p className="type-body-sm text-fg-secondary">{t("public.deadline", { date: formatDate(rfq.deadline, locale) })}</p>}
        {rfq.notes && <p className="type-body-sm text-fg">{rfq.notes}</p>}
      </header>

      {sent && (
        <InfoBanner
          tone="success"
          icon={<CircleCheck />}
          title={t("public.sent")}
          description={t("public.sentHint")}
        />
      )}

      {!rfq.open && (
        <InfoBanner
          tone="neutral"
          icon={<TriangleAlert />}
          title={t("public.closed")}
        />
      )}

      <ul className="space-y-3">
        {rfq.lines.map((line, index) => (
          <li
            key={line.rfq_line_id}
            className="space-y-2 rounded-card border border-border bg-surface p-4"
          >
            <p className="type-body-sm font-semibold text-fg">
              <bdi>{line.item_name}</bdi>
              <span className="ms-2 type-caption text-fg-muted">
                {fmtQty(line.qty)} <span dir="ltr">{line.uom_symbol}</span>
              </span>
            </p>
            {line.notes && <p className="type-caption text-fg-secondary">{line.notes}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField
                id={`public-price-${index}`}
                label={t("public.price")}
              >
                <Input
                  id={`public-price-${index}`}
                  inputMode="decimal"
                  dir="ltr"
                  disabled={!rfq.open}
                  value={values.lines[index]?.unit_price ?? ""}
                  onChange={(event) => setLine(index, { unit_price: event.target.value })}
                />
              </FormField>
              <FormField
                id={`public-lead-${index}`}
                label={t("rfqs.leadTime")}
              >
                <Input
                  id={`public-lead-${index}`}
                  inputMode="numeric"
                  dir="ltr"
                  disabled={!rfq.open}
                  value={values.lines[index]?.lead_time_days ?? ""}
                  onChange={(event) => setLine(index, { lead_time_days: event.target.value.replace(/\D/g, "") })}
                />
              </FormField>
            </div>
          </li>
        ))}
      </ul>

      <section className="space-y-3 rounded-card border border-border bg-surface p-4">
        <div className="space-y-1">
          <h2 className="type-body-sm font-semibold text-fg">{t("public.files.title")}</h2>
          <p className="type-caption text-fg-secondary">{t("public.files.hint")}</p>
        </div>
        {files.length > 0 && (
          <ul className="space-y-2">
            {files.map((file) => (
              <li
                key={file.id}
                className="flex items-center gap-3 rounded-input border border-border px-3 py-2"
              >
                <FileText
                  aria-hidden="true"
                  className="size-4 shrink-0 text-fg-secondary"
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate type-body-sm text-fg"><bdi>{file.file_name}</bdi></p>
                  <p className="type-caption text-fg-muted" dir="ltr">{formatFileSize(file.size_bytes, locale)}</p>
                </div>
                {rfq.open && (
                  <IconButton
                    aria-label={t("public.files.remove", { name: file.file_name })}
                    variant="ghost"
                    size="sm"
                    icon={<Trash2 />}
                    disabled={remove.isPending}
                    onClick={() => {
                      remove
                        .mutateAsync(file.id)
                        .then(() => setFiles((current) => current.filter((one) => one.id !== file.id)))
                        .catch(showError);
                    }}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
        {rfq.open && files.length < ATTACHMENT_MAX_FILES && (
          <FileDropzone
            id="public-file"
            file={null}
            onFileChange={pickFile}
            accept={ATTACHMENT_ACCEPT}
            title={upload.isPending ? t("public.files.uploading") : t("public.files.choose")}
            hint={t("public.files.limits", { count: ATTACHMENT_MAX_FILES })}
            removeLabel={t("public.files.removeShort")}
            error={fileError ?? undefined}
            disabled={upload.isPending}
            locale={locale}
          />
        )}
        {fileError && files.length >= ATTACHMENT_MAX_FILES && <p className="type-caption text-danger">{fileError}</p>}
        <FormField
          id="public-total"
          label={t("public.total")}
          description={t("public.totalHint")}
        >
          <Input
            id="public-total"
            inputMode="decimal"
            dir="ltr"
            disabled={!rfq.open}
            value={values.total_amount ?? ""}
            onChange={(event) => setValues((current) => ({ ...current, total_amount: event.target.value }))}
          />
        </FormField>
      </section>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          id="public-valid"
          label={t("rfqs.validUntil")}
        >
          <Input
            id="public-valid"
            type="date"
            disabled={!rfq.open}
            value={values.valid_until}
            onChange={(event) => setValues((current) => ({ ...current, valid_until: event.target.value }))}
          />
        </FormField>
        <FormField
          id="public-terms"
          label={t("docs.fields.paymentTerms")}
        >
          <Input
            id="public-terms"
            inputMode="numeric"
            dir="ltr"
            disabled={!rfq.open}
            value={values.payment_terms_days}
            onChange={(event) => setValues((current) => ({ ...current, payment_terms_days: event.target.value.replace(/\D/g, "") }))}
          />
        </FormField>
      </div>

      <FormField
        id="public-notes"
        label={t("docs.fields.notes")}
      >
        <Textarea
          id="public-notes"
          rows={2}
          maxLength={500}
          disabled={!rfq.open}
          value={values.notes}
          onChange={(event) => setValues((current) => ({ ...current, notes: event.target.value }))}
        />
      </FormField>

      {rfq.open && !body && <p className="type-caption text-fg-secondary">{t("public.needPriceOrFile")}</p>}

      {rfq.open && (
        <div className="flex justify-end">
          <Button
            disabled={!body}
            isLoading={answer.isPending}
            loadingText={t("common.saving")}
            onClick={() => {
              if (!body) return;

              answer
                .mutateAsync(body)
                .then(() => setSent(true))
                .catch((error) => {
                  const errorCode = toApiError(error).code;

                  if (errorCode === "TAX_GROUP_REQUIRED") {
                    toast.error(t("public.taxNotSet"));

                    return;
                  }

                  if (errorCode === "RFQ_QUOTE_EMPTY") {
                    toast.error(t("public.needPriceOrFile"));

                    return;
                  }

                  showError(error);
                });
            }}
          >
            {t(rfq.my_quote ? "public.replace" : "public.send")}
          </Button>
        </div>
      )}
    </>
  );
}
