import {
  useState,
} from "react";

import {
  CircleCheck,
  FileQuestion,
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
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  Select,
  Skeleton,
  Textarea,
} from "@onsetway/ui";

import {
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  fmtQty,
} from "./doc-common";

import {
  quoteBody,
  useAnswerPublicRfq,
  usePublicRfq,
  type PublicRfq,
  type QuoteValues,
} from "./rfqs";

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

  const query =
    usePublicRfq(token);

  const code =
    query.isError ? toApiError(query.error).code : null;

  return (
    <main
      dir={i18n.dir()}
      className="mx-auto min-h-dvh max-w-3xl space-y-5 bg-canvas p-4 sm:p-8"
    >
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

  const groups =
    useTaxGroups();

  const options =
    (groups.data ?? []).filter((group) => group.isActive).map((group) => ({ value: group.code, label: group.name }));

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

  const body =
    quoteBody(values);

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

      {rfq.open && options.length === 0 && !groups.isPending && (
        <InfoBanner
          tone="warning"
          icon={<TriangleAlert />}
          title={t("public.noTaxList")}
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
            <div className="grid gap-3 sm:grid-cols-3">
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
                id={`public-tax-${index}`}
                label={t("docs.fields.taxGroup")}
              >
                <Select
                  aria-label={t("docs.fields.taxGroup")}
                  dir={i18n.dir()}
                  disabled={!rfq.open}
                  value={values.lines[index]?.tax_group_code ?? ""}
                  placeholder={t("docs.pickTax")}
                  onValueChange={(tax_group_code) => setLine(index, { tax_group_code })}
                  options={options}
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
                .catch(showError);
            }}
          >
            {t(rfq.my_quote ? "public.replace" : "public.send")}
          </Button>
        </div>
      )}
    </>
  );
}
