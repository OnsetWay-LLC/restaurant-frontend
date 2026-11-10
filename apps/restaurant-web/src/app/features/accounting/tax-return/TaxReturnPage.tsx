import {
  useMemo,
  useState,
} from "react";

import {
  CheckCircle2,
  FilePlus2,
  FileSignature,
  Landmark,
  Lock,
  RefreshCw,
  ShieldAlert,
  TriangleAlert,
} from "lucide-react";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
  TabsList,
  TabsTrigger,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
} from "../accounting.queries";

import {
  Amount,
} from "../components/accounting-ui";

import {
  BookPicker,
} from "../components/book-picker";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  useAvailableTemplates,
  useLockCheck,
} from "../tax-engine/tax-engine.api";

import {
  isBlockingWarning,
  pickLabel,
  VERIFICATION_TONE,
  type Verification,
} from "../tax-engine/tax-engine-logic";

import {
  CalendarPanel,
  HistoryPanel,
  OutputButton,
  OutputLedgerPanel,
  PaymentPanel,
  ReconciliationPanel,
} from "./TaxReturnPanels";

import {
  BOX_SECTIONS,
  isEditable,
  returnActions,
  TAX_FORMS,
  toManualInputs,
  usePendingReviews,
  useReturnAction,
  useReviewInputs,
  useSaveDraft,
  useTaxPreview,
  useTaxReturn,
  useTaxReturns,
  type BoxAmount,
  type ManualInputs,
  type TaxBox,
  type TaxForm,
} from "./tax-return.api";

/*
 * The month before this one: the usual
 * period to file.
 */
function lastMonth(): { from: string; to: string } {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const last = new Date(now.getFullYear(), now.getMonth(), 0);
  const day = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

  return { from: day(first), to: day(last) };
}

/*
 * ==========================================
 * TAX RETURN — /accounting/tax-return
 * ==========================================
 *
 * §14.4:
 *  1 Form + period + book → preview
 *  2 "Input review": purchase documents
 *    waiting for an eligible / not eligible
 *    decision (input tax counts only when
 *    eligible)
 *  3 Fill the boxes the system has no source
 *    for → Save draft
 *  4 Complete → Approve (someone else than the
 *    preparer) — the figures freeze
 *  5 After filing on the portal → record the
 *    notice number
 *  6 A later change → Amend (a new copy; the
 *    old one is superseded)
 * The "not filed anywhere" notice stays at
 * the top.
 */
export function TaxReturnPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const {
    profile,
  } =
    useAccessProfile();

  const settings =
    useAccountingSettings();

  const who = {
    me: profile?.user.id ?? null,
    canUpdate: useCan(ACC.periodUpdate),
    canApprove: useCan(ACC.periodApprove),
    allowSelfApproval: settings.data?.allowSelfApproval ?? false,
  };

  const defaults =
    lastMonth();

  const list =
    useListUrlState(["form", "from", "to", "return", "tab"]);

  const {
    books,
    book,
    bookId,
    openBooks,
    mother,
    setBook,
  } =
    useBookParam();

  /*
   * T2 §5: the forms offered are the templates
   * available to the book's branch (branch
   * assignment → country assignment → every
   * active template of its country). The two
   * Jordan forms stay when none is listed.
   */
  const available =
    useAvailableTemplates({ branch_id: book?.branchId }, Boolean(book?.branchId));

  const formOptions =
    useMemo(
      () => {
        const language = i18n.resolvedLanguage ?? "en";
        const rows = available.data ?? [];

        return rows.length
          ? rows.map((row) => ({ value: row.code, label: pickLabel(row.name_ar, row.name_en, language, t(`taxReturn.forms.${row.code}`, { defaultValue: t("taxReturn.formUnnamed") })) }))
          : TAX_FORMS.map((value) => ({ value, label: t(`taxReturn.forms.${value}`) }));
      },
      [available.data, t],
    );

  const form: TaxForm =
    list.filters.form ?? formOptions[0]?.value ?? "JO_GST";

  const returns =
    useTaxReturns({ form, bookId, motherId: mother?.branchId ?? null });

  const selectedId =
    list.filters.return ?? null;

  const saved =
    useTaxReturn(selectedId);

  const from =
    saved.data?.return?.from ?? list.filters.from ?? defaults.from;

  const to =
    saved.data?.return?.to ?? list.filters.to ?? defaults.to;

  const preview =
    useTaxPreview({ form, from, to, bookId }, !selectedId && !books.isPending && Boolean(bookId));

  const view =
    selectedId ? saved.data : preview.data;

  const loading =
    selectedId ? saved.isPending : preview.isPending;

  const record =
    view?.return ?? null;

  const pending =
    usePendingReviews({ from, to }, true);

  const [
    inputs,
    setInputs,
  ] =
    useState<ManualInputs>({});

  /*
   * Start from what the return already holds
   * whenever another return / period loads.
   */
  const inputsKey =
    `${record?.id ?? "new"}|${record?.status ?? ""}|${form}|${from}|${to}`;

  const [
    inputsFor,
    setInputsFor,
  ] =
    useState(inputsKey);

  if (inputsFor !== inputsKey) {
    setInputsFor(inputsKey);
    setInputs(record?.manual_inputs ?? {});
  }

  const save =
    useSaveDraft();

  const act =
    useReturnAction();

  const showError =
    useAccountingErrorToast();

  const [
    dialog,
    setDialog,
  ] =
    useState<"approve" | "amend" | "record-filing" | null>(null);

  const [
    reference,
    setReference,
  ] =
    useState("");

  const TABS = ["boxes", "inputs", "reconciliation", "history", "calendar"] as const;

  const tab =
    (TABS as readonly string[]).includes(list.filters.tab ?? "") ? (list.filters.tab as (typeof TABS)[number]) : "boxes";

  /*
   * T2 §8: an approved return locks its days;
   * the check warns before saving a new one.
   */
  const lock =
    useLockCheck({ date: from, book_branch_id: bookId ?? undefined }, !selectedId && Boolean(from));

  const formOption =
    formOptions.find((option) => option.value === form);

  const actions =
    view?.computed ? returnActions(record, view.computed, who) : null;

  const editableNow =
    !record || record.status === "draft";

  const locale =
    i18n.resolvedLanguage ?? "en";

  const onSave =
    () => {
      save.mutate(
        { form, from, to, ...(bookId ? { book_branch_id: bookId } : {}), manual_inputs: toManualInputs(inputs) },
        {
          onSuccess: (result) => {
            toast.success(t("taxReturn.saved"));

            if (result.return && result.return.id !== selectedId) {
              list.setFilter("return", result.return.id);
            }
          },
          onError: showError,
        },
      );
    };

  const sections =
    useMemo(
      () => BOX_SECTIONS.map((section) => ({ section, boxes: (view?.computed?.boxes ?? []).filter((box) => box.section === section) })).filter((group) => group.boxes.length),
      [view],
    );

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("taxReturn.title")}
        description={t("taxReturn.description")}
      />

      <InfoBanner
        tone="warning"
        icon={<Landmark />}
        title={t("taxReturn.internalTitle")}
        description={view?.notice ?? t("taxReturn.internalDescription")}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <BookPicker
          id="tax-return-book"
          books={openBooks}
          value={book}
          onChange={setBook}
        />
        <FormField
          id="tax-return-form"
          label={t("taxReturn.form")}
          className="gap-1 sm:w-64"
        >
          <Select
            aria-label={t("taxReturn.form")}
            dir={i18n.dir()}
            value={form}
            disabled={Boolean(selectedId)}
            onValueChange={(value) => list.setFilters({ form: value === formOptions[0]?.value ? null : value, return: null })}
            options={formOption ? formOptions : [...formOptions, { value: form, label: t(`taxReturn.forms.${form}`, { defaultValue: t("taxReturn.formUnnamed") }) }]}
          />
        </FormField>
        <FormField
          id="tax-return-from"
          label={t("reports.from")}
          className="gap-1 sm:w-44"
        >
          <Input
            id="tax-return-from"
            type="date"
            value={from}
            disabled={Boolean(selectedId)}
            onChange={(event) => list.setFilter("from", event.target.value || null)}
          />
        </FormField>
        <FormField
          id="tax-return-to"
          label={t("reports.to")}
          className="gap-1 sm:w-44"
        >
          <Input
            id="tax-return-to"
            type="date"
            value={to}
            disabled={Boolean(selectedId)}
            onChange={(event) => list.setFilter("to", event.target.value || null)}
          />
        </FormField>
      </div>

      {(returns.data ?? []).length > 0 && (
        <div
          role="group"
          aria-label={t("taxReturn.saved_list")}
          className="flex flex-wrap items-center gap-2"
        >
          <span className="type-caption text-fg-secondary">{t("taxReturn.saved_list")}:</span>
          <ChoiceChip
            selected={!selectedId}
            onClick={() => list.setFilter("return", null)}
          >
            <FilePlus2
              aria-hidden="true"
              className="size-3.5"
            />
            {t("taxReturn.preview")}
          </ChoiceChip>
          {(returns.data ?? []).map((item) => (
            <ChoiceChip
              key={item.id}
              selected={selectedId === item.id}
              onClick={() => list.setFilter("return", item.id)}
            >
              {formatDay(item.from, locale)} – {formatDay(item.to, locale)} · {t(`taxReturn.status.${item.status}`)}
            </ChoiceChip>
          ))}
        </div>
      )}

      <Tabs
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) => list.setFilter("tab", value === "boxes" ? null : value)}
      >
        <TabsList aria-label={t("taxReturn.title")}>
          <TabsTrigger value="boxes">{t("taxReturn.tabs.boxes")}</TabsTrigger>
          <TabsTrigger value="inputs">
            {t("taxReturn.tabs.inputs")}
            {(pending.data ?? []).length > 0 && <Badge variant="warning">{(pending.data ?? []).length}</Badge>}
          </TabsTrigger>
          <TabsTrigger value="reconciliation">{t("taxReturn.tabs.reconciliation")}</TabsTrigger>
          <TabsTrigger value="history">{t("taxReturn.tabs.history")}</TabsTrigger>
          <TabsTrigger value="calendar">{t("taxReturn.tabs.calendar")}</TabsTrigger>
        </TabsList>
      </Tabs>

      {lock.data?.locked && !selectedId && (
        <InfoBanner
          tone="warning"
          icon={<Lock />}
          title={t("taxReturn.lock.title")}
          description={t("taxReturn.lock.description")}
        />
      )}

      {tab === "inputs" ? (
        <InputReviews
          from={from}
          to={to}
          canDecide={who.canUpdate && editableNow}
        />
      ) : tab === "reconciliation" ? (
        <ReconciliationPanel
          form={form}
          from={from}
          to={to}
          bookId={bookId}
        />
      ) : tab === "history" ? (
        <HistoryPanel
          returnId={record?.id ?? null}
          amends={Boolean(record?.amends_id)}
          onOpen={(id) => list.setFilters({ return: id, tab: null })}
        />
      ) : tab === "calendar" ? (
        <CalendarPanel
          form={form}
          bookId={bookId}
          onOpen={(id) => list.setFilters({ return: id, tab: null })}
        />
      ) : loading ? (
        <Skeleton className="h-80 rounded-card" />
      ) : !view?.computed ? (
        <AccountingLoadError
          error={(selectedId ? saved.error : preview.error) ?? new Error("Unexpected answer")}
          onRetry={() => {
            void (selectedId ? saved.refetch() : preview.refetch());
          }}
        />
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="info">
              {view.template ? pickLabel(view.template.name_ar, view.template.name_en, locale, formOption?.label ?? "") : (formOption?.label ?? t("taxReturn.formUnnamed"))}
            </Badge>
            {view.template?.version !== undefined && <span className="type-caption text-fg-secondary">{t("taxReturn.templateVersion", { version: view.template.version })}</span>}
            {record && <Badge variant={record.status === "approved" ? "success" : "neutral"}>{t(`taxReturn.status.${record.status}`)}</Badge>}
            {view.computed.complete ? (
              <span className="inline-flex items-center gap-1.5 type-body-sm text-success">
                <CheckCircle2
                  aria-hidden="true"
                  className="size-4"
                />
                {t("taxReturn.complete")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 type-body-sm text-warning">
                <TriangleAlert
                  aria-hidden="true"
                  className="size-4"
                />
                {t("taxReturn.incomplete")}
              </span>
            )}
            <span className="type-caption text-fg-secondary">
              {view.due_date ? t("taxReturn.dueOn", { date: formatDay(view.due_date, locale) }) : t("taxReturn.due", { date: formatDay(view.due_date_estimate, locale) })}
            </span>
            {record?.filing_reference && <span className="type-caption text-fg-secondary">{t("taxReturn.filed", { reference: record.filing_reference })}</span>}
          </div>

          {(view.computed.warnings ?? []).map((warning) => {
            const known = t(`taxReturn.warnings.${warning.code}`, { defaultValue: "" });
            const blocking = isBlockingWarning(warning.code, warning.blocking);

            return (
              <InfoBanner
                key={warning.code}
                tone={blocking ? "danger" : "warning"}
                icon={<TriangleAlert />}
                title={known || t("taxReturn.warnings.generic")}
                description={[blocking ? t("taxReturn.blocking") : "", known ? "" : warning.message].filter(Boolean).join(" ") || undefined}
                action={
                  warning.code === "TEMPLATE_NEWER_AVAILABLE" && record && record.status === "draft" && who.canUpdate ? (
                    <Button
                      size="sm"
                      variant="outline"
                      isLoading={act.isPending}
                      onClick={() => {
                        act.mutate(
                          { id: record.id, action: "refresh-template" },
                          { onSuccess: () => toast.success(t("taxReturn.templateRefreshed")), onError: showError },
                        );
                      }}
                    >
                      <RefreshCw aria-hidden="true" className="size-4" />
                      {t("taxReturn.refreshTemplate")}
                    </Button>
                  ) : undefined
                }
              />
            );
          })}

          {(view.computed.missing ?? []).length > 0 && (
            <InfoBanner
              tone="danger"
              icon={<TriangleAlert />}
              title={t("taxReturn.missingTitle")}
              description={t("taxReturn.missing", { boxes: (view.computed.missing ?? []).join("، ") })}
            />
          )}

          <OutputLedgerPanel ledger={view.computed.output_ledger} />

          {sections.map(({ section, boxes }) => (
            <section
              key={section}
              className="overflow-x-auto rounded-card border border-border bg-surface"
            >
              <h2 className="border-b border-border px-4 py-3 type-body-sm font-semibold text-fg">{t(`taxReturn.sections.${section}`)}</h2>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-16">{t("taxReturn.box")}</TableHead>
                    <TableHead>{t("taxReturn.item")}</TableHead>
                    <TableHead className="text-end">{t("taxReturn.value")}</TableHead>
                    <TableHead className="text-end">{t("taxReturn.tax")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {boxes.map((box) => (
                    <BoxRow
                      key={box.key}
                      box={box}
                      editable={editableNow && who.canUpdate}
                      inputs={inputs}
                      onChange={(field, value) => setInputs((current) => ({ ...current, [box.key]: { ...current[box.key], [field]: value } }))}
                    />
                  ))}
                </TableBody>
              </Table>
            </section>
          ))}

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface px-4 py-3">
            <span className="type-body font-semibold text-fg">
              {t("taxReturn.netPayable")}: <Amount value={view.computed.net_payable} strong />
            </span>
            <div className="flex flex-wrap gap-2">
              {record && <OutputButton returnId={record.id} />}
              {actions?.save && (
                <Button
                  variant="outline"
                  isLoading={save.isPending}
                  loadingText={t("common.saving")}
                  onClick={onSave}
                >
                  {t("taxReturn.saveDraft")}
                </Button>
              )}
              {actions?.approve && (
                <Button
                  disabled={actions.approveBlocked}
                  onClick={() => setDialog("approve")}
                >
                  {t("taxReturn.approve")}
                </Button>
              )}
              {actions?.recordFiling && (
                <Button onClick={() => setDialog("record-filing")}>
                  <FileSignature
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("taxReturn.recordFiling")}
                </Button>
              )}
              {actions?.amend && (
                <Button
                  variant="outline"
                  onClick={() => setDialog("amend")}
                >
                  {t("taxReturn.amend")}
                </Button>
              )}
            </div>
          </div>

          {actions?.approve && actions.selfBlocked && (
            <InfoBanner
              tone="neutral"
              icon={<ShieldAlert />}
              title={t("taxReturn.selfApprovalTitle")}
              description={t("taxReturn.selfApproval")}
            />
          )}
          {!record && actions?.save && <p className="type-caption text-fg-secondary">{t("taxReturn.previewHint")}</p>}

          {record && record.status !== "draft" && (
            <PaymentPanel
              returnId={record.id}
              payment={view.payment}
              penalty={view.late_penalty}
              canPay={who.canUpdate}
            />
          )}
        </div>
      )}

      {dialog && record && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDialog(null)}
          title={t(`taxReturn.confirm.${dialog}.title`)}
          description={t(`taxReturn.confirm.${dialog}.description`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`taxReturn.confirm.${dialog}.action`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="primary"
          confirmDisabled={dialog === "record-filing" && !reference.trim()}
          onConfirm={async () => {
            const result = await act.mutateAsync({ id: record.id, action: dialog, reference: reference.trim() });

            toast.success(t(`taxReturn.confirm.${dialog}.done`));
            setReference("");

            if (result.return && result.return.id !== record.id) {
              list.setFilter("return", result.return.id);
            }
          }}
          onConfirmError={showError}
        >
          {dialog === "record-filing" && (
            <FormField
              id="tax-return-reference"
              label={t("taxReturn.reference")}
              required
            >
              <Input
                id="tax-return-reference"
                dir="ltr"
                autoComplete="off"
                maxLength={100}
                value={reference}
                onChange={(event) => setReference(event.target.value)}
              />
            </FormField>
          )}
        </ConfirmDialog>
      )}
    </section>
  );
}

function SourceBadge({
  amount,
}: {
  amount: BoxAmount;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return <span className={`type-caption ${amount.source === "needs_input" ? "text-warning" : "text-fg-muted"}`}>{t(`taxReturn.sourceTags.${amount.source}`, { defaultValue: t("taxReturn.sourceTags.other") })}</span>;
}

function BoxRow({
  box,
  editable,
  inputs,
  onChange,
}: {
  box: TaxBox;
  editable: boolean;
  inputs: ManualInputs;
  onChange: (field: "value" | "tax", value: string) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const cell =
    (field: "value" | "tax", amount: BoxAmount | null) => {
      if (!amount) {
        return <span className="text-fg-muted">—</span>;
      }

      if (editable && isEditable(amount)) {
        return (
          <div className="flex flex-col items-end gap-1">
            <Input
              aria-label={t("taxReturn.inputFor", { box: box.key, field: t(`taxReturn.${field}`) })}
              dir="ltr"
              inputMode="decimal"
              className="w-32 text-end"
              isInvalid={amount.source === "needs_input" && !inputs[box.key]?.[field]}
              value={inputs[box.key]?.[field] ?? (amount.amount && amount.source === "manual" ? amount.amount : "")}
              onChange={(event) => onChange(field, event.target.value)}
            />
            <SourceBadge amount={amount} />
          </div>
        );
      }

      return (
        <div className="flex flex-col items-end">
          <Amount value={amount.amount} />
          <SourceBadge amount={amount} />
          {field === "value" && (box.rates ?? []).length > 0 && (
            <ul className="mt-1 space-y-0.5 text-end">
              {(box.rates ?? []).map((row) => (
                <li key={row.rate} className="type-caption text-fg-muted">
                  {t("taxReturn.rateLine", { rate: row.rate })} · <Amount value={row.value} muted /> · <Amount value={row.tax} muted />
                </li>
              ))}
            </ul>
          )}
        </div>
      );
    };

  const language =
    i18n.resolvedLanguage ?? "en";

  const label =
    box.label_ar || box.label_en ? pickLabel(box.label_ar, box.label_en, language, box.label) : t(`taxReturn.boxes.${box.key.replace(".", "_")}`, { defaultValue: box.label });

  const verification =
    box.verification as Verification | null | undefined;

  return (
    <TableRow className={box.value?.source === "needs_input" || box.tax?.source === "needs_input" ? "bg-warning-soft/30" : ""}>
      <TableCell>
        <bdi
          dir="ltr"
          className="font-mono"
        >
          {box.official_no ?? box.key}
        </bdi>
      </TableCell>
      <TableCell>
        <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
          {label}
          {verification && VERIFICATION_TONE[verification] && <Badge variant={VERIFICATION_TONE[verification]}>{t(`taxReturn.verification.${verification}`)}</Badge>}
        </p>
        {box.memo && <p className="type-caption text-fg-muted">{box.memo}</p>}
        {box.required_source && (box.value?.source === "needs_input" || box.tax?.source === "needs_input") && <p className="type-caption text-warning">{box.required_source}</p>}
      </TableCell>
      <TableCell className="text-end">{cell("value", box.value)}</TableCell>
      <TableCell className="text-end">{cell("tax", box.tax)}</TableCell>
    </TableRow>
  );
}

function InputReviews({
  from,
  to,
  canDecide,
}: {
  from: string;
  to: string;
  canDecide: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const pending =
    usePendingReviews({ from, to }, true);

  const review =
    useReviewInputs();

  const showError =
    useAccountingErrorToast();

  const [
    rejecting,
    setRejecting,
  ] =
    useState<{ type: string; id: string; number: string } | null>(null);

  const [
    reason,
    setReason,
  ] =
    useState("");

  const locale =
    i18n.resolvedLanguage ?? "en";

  const decide =
    (items: { document_type: string; document_id: string; status: "eligible" | "not_eligible"; reason?: string }[]) =>
      review.mutateAsync(items).then(() => {
        toast.success(t("taxReturn.reviews.saved", { count: items.length }));
      });

  if (pending.isPending) {
    return <Skeleton className="h-40 rounded-card" />;
  }

  const rows =
    pending.data ?? [];

  if (rows.length === 0) {
    return (
      <p className="flex items-center gap-2 rounded-card border border-border bg-surface px-4 py-6 type-body-sm text-success">
        <CheckCircle2
          aria-hidden="true"
          className="size-4"
        />
        {t("taxReturn.reviews.none")}
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <p className="type-caption text-fg-secondary">{t("taxReturn.reviews.hint")}</p>
      {canDecide && (
        <Button
          size="sm"
          variant="outline"
          isLoading={review.isPending}
          loadingText={t("common.saving")}
          onClick={() => {
            decide(rows.map((row) => ({ document_type: row.document_type, document_id: row.document_id, status: "eligible" }))).catch(showError);
          }}
        >
          {t("taxReturn.reviews.allEligible")}
        </Button>
      )}
      <div className="overflow-x-auto rounded-card border border-border bg-surface">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("taxReturn.reviews.document")}</TableHead>
              <TableHead>{t("taxReturn.reviews.supplier")}</TableHead>
              <TableHead className="text-end">{t("taxReturn.reviews.taxable")}</TableHead>
              <TableHead className="text-end">{t("taxReturn.tax")}</TableHead>
              {canDecide && <TableHead className="text-end">{t("taxReturn.reviews.decision")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.document_id}>
                <TableCell>
                  <bdi
                    dir="ltr"
                    className="font-mono"
                  >
                    {row.document_number}
                  </bdi>
                  <span className="ms-2 type-caption text-fg-muted">
                    {t(`taxReturn.reviews.types.${row.document_type}`)} · {formatDay(row.document_date, locale)}
                  </span>
                </TableCell>
                <TableCell>{row.supplier_name ?? "—"}</TableCell>
                <TableCell className="text-end">
                  <Amount value={row.taxable} />
                </TableCell>
                <TableCell className="text-end">
                  <Amount value={row.tax} />
                </TableCell>
                {canDecide && (
                  <TableCell className="text-end">
                    <div className="flex justify-end gap-2">
                      <Button
                        size="sm"
                        onClick={() => {
                          decide([{ document_type: row.document_type, document_id: row.document_id, status: "eligible" }]).catch(showError);
                        }}
                      >
                        {t("taxReturn.reviews.eligible")}
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive-outline"
                        onClick={() => {
                          setReason("");
                          setRejecting({ type: row.document_type, id: row.document_id, number: row.document_number });
                        }}
                      >
                        {t("taxReturn.reviews.notEligible")}
                      </Button>
                    </div>
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {rejecting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRejecting(null)}
          title={t("taxReturn.reviews.notEligibleTitle", { number: rejecting.number })}
          description={t("taxReturn.reviews.notEligibleDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("taxReturn.reviews.notEligible")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          confirmDisabled={!reason.trim()}
          onConfirm={() => decide([{ document_type: rejecting.type, document_id: rejecting.id, status: "not_eligible", reason: reason.trim() }])}
          onConfirmError={showError}
        >
          <FormField
            id="tax-review-reason"
            label={t("taxReturn.reviews.reason")}
            required
          >
            <Textarea
              id="tax-review-reason"
              rows={2}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormField>
        </ConfirmDialog>
      )}
    </div>
  );
}
