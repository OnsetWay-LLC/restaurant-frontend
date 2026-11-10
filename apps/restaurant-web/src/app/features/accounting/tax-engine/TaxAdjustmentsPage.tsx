import {
  useState,
} from "react";

import {
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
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
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  formatDay,
  todayDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  Amount,
} from "../components/accounting-ui";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  BookPicker,
} from "../components/book-picker";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  ADJUSTMENT_DIRECTIONS,
  adjustmentBody,
  adjustmentProblems,
  pickLabel,
  type AdjustmentValues,
} from "./tax-engine-logic";

import {
  TAXE,
  useAdjustments,
  useCreateAdjustment,
  useTemplates,
  useVoidAdjustment,
} from "./tax-engine.api";

import {
  Empty,
  Panel,
  ReasonSheet,
} from "./tax-engine-ui";

import {
  lang,
  useTx,
} from "./tax-engine-hooks";

/*
 * ==========================================
 * TAX ADJUSTMENTS — /accounting/tax-adjustments
 * ==========================================
 *
 * T2 §7: what used to be typed into boxes
 * 12/13 is now this register — the return
 * adds up the period's active movements. A
 * voided one stays for the audit. A locked
 * period answers TAX_PERIOD_LOCKED.
 */
export function TaxAdjustmentsPage() {
  const t = useTx();
  const list = useListUrlState(["template"]);
  const { book, bookId, openBooks, setBook } = useBookParam();
  const templateCode = list.filters.template ?? "";
  const rows = useAdjustments({ template_code: templateCode || undefined, book_branch_id: bookId ?? undefined });
  const templates = useTemplates({ status: "active" });
  const canManage = useCan(TAXE.adjustmentManage);
  const voidIt = useVoidAdjustment();
  const [adding, setAdding] = useState(false);
  const [voiding, setVoiding] = useState<string | null>(null);
  const language = lang();
  const templateOptions = (templates.data ?? []).map((row) => ({ value: row.code, label: pickLabel(row.name_ar, row.name_en, language, row.code) }));
  const templateName = (code: string) => templateOptions.find((option) => option.value === code)?.label ?? code;

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("taxEngine.adjustments.title")}
        description={t("taxEngine.adjustments.description")}
        actions={canManage && (
          <Button onClick={() => setAdding(true)}>
            <Plus aria-hidden="true" className="size-4" />
            {t("taxEngine.adjustments.new")}
          </Button>
        )}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <BookPicker id="adj-book" books={openBooks} value={book} onChange={setBook} />
        <FormField id="adj-template" label={t("taxEngine.assignments.template")} className="gap-1 sm:w-64">
          <Select aria-label={t("taxEngine.assignments.template")} dir={i18n.dir()} value={templateCode || "all"} onValueChange={(value) => list.setFilter("template", value === "all" ? null : value)} options={[{ value: "all", label: t("taxEngine.all") }, ...templateOptions]} />
        </FormField>
      </div>

      {rows.isPending ? (
        <Skeleton className="h-60 rounded-card" />
      ) : rows.error ? (
        <AccountingLoadError error={rows.error} onRetry={() => void rows.refetch()} />
      ) : (
        <Panel title={t("taxEngine.adjustments.list")}>
          {(rows.data ?? []).length === 0 ? (
            <Empty>{t("taxEngine.adjustments.none")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxEngine.date")}</TableHead>
                  <TableHead>{t("taxEngine.adjustments.direction")}</TableHead>
                  <TableHead>{t("taxEngine.reason")}</TableHead>
                  <TableHead className="text-end">{t("taxEngine.amount")}</TableHead>
                  <TableHead>{t("taxEngine.status")}</TableHead>
                  <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(rows.data ?? []).map((row) => {
                  const voided = Boolean(row.voided_at) || row.status === "voided";

                  return (
                    <TableRow key={row.id} className={voided ? "opacity-60" : ""}>
                      <TableCell>
                        {formatDay(row.adjustment_date, language)}
                        <p className="type-caption text-fg-muted">{templateName(row.template_code)}</p>
                      </TableCell>
                      <TableCell>{t(`taxEngine.adjustments.directions.${row.direction}`, { defaultValue: row.direction })}</TableCell>
                      <TableCell>
                        {row.reason}
                        {row.reference && <p className="type-caption text-fg-muted"><bdi dir="ltr">{row.reference}</bdi></p>}
                      </TableCell>
                      <TableCell className="text-end"><Amount value={row.amount} /></TableCell>
                      <TableCell><Badge variant={voided ? "neutral" : "success"}>{voided ? t("taxEngine.adjustments.voided") : t("taxEngine.adjustments.active")}</Badge></TableCell>
                      <TableCell className="text-end">
                        {canManage && !voided && <Button size="sm" variant="destructive-outline" onClick={() => setVoiding(row.id)}>{t("taxEngine.void")}</Button>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {adding && <AdjustmentSheet templates={templateOptions} bookId={bookId} onClose={() => setAdding(false)} />}
      {voiding && (
        <ReasonSheet
          title={t("taxEngine.adjustments.voidTitle")}
          description={t("taxEngine.adjustments.voidDescription")}
          submitLabel={t("taxEngine.void")}
          destructive
          onClose={() => setVoiding(null)}
          onSubmit={async (reason) => {
            await voidIt.mutateAsync({ id: voiding, reason });
            toast.success(t("taxEngine.adjustments.voidDone"));
          }}
        />
      )}
    </section>
  );
}

function AdjustmentSheet({ templates, bookId, onClose }: { templates: { value: string; label: string }[]; bookId: string | null; onClose: () => void }) {
  const t = useTx();
  const create = useCreateAdjustment();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState<AdjustmentValues>({ templateCode: templates[0]?.value ?? "", direction: "in_favour_registrant", date: todayDay(), amount: "", reason: "", reference: "" });
  const [tried, setTried] = useState(false);
  const problems = adjustmentProblems(values);
  const err = (field: keyof AdjustmentValues) => (tried && problems[field] ? t(problems[field]!, { min: 3, max: 500 }) : undefined);
  const set = (field: keyof AdjustmentValues, value: string) => setValues((current) => ({ ...current, [field]: value }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxEngine.adjustments.new")}
      submitLabel={t("common.save")}
      isSubmitting={create.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(adjustmentBody(values, bookId));
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="ad-template" label={t("taxEngine.assignments.template")} required error={err("templateCode")}>
        <Select aria-label={t("taxEngine.assignments.template")} dir={i18n.dir()} value={values.templateCode} placeholder={t("taxEngine.choose")} onValueChange={(value) => set("templateCode", value)} options={templates} />
      </FormField>
      <FormField id="ad-direction" label={t("taxEngine.adjustments.direction")} required error={err("direction")}>
        <Select aria-label={t("taxEngine.adjustments.direction")} dir={i18n.dir()} value={values.direction} onValueChange={(value) => set("direction", value)} options={ADJUSTMENT_DIRECTIONS.map((value) => ({ value, label: t(`taxEngine.adjustments.directions.${value}`) }))} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="ad-date" label={t("taxEngine.date")} required error={err("date")}>
          <Input id="ad-date" type="date" dir="ltr" value={values.date} onChange={(event) => set("date", event.target.value)} />
        </FormField>
        <FormField id="ad-amount" label={t("taxEngine.amount")} required error={err("amount")}>
          <Input id="ad-amount" dir="ltr" inputMode="decimal" value={values.amount} onChange={(event) => set("amount", event.target.value)} />
        </FormField>
      </div>
      <FormField id="ad-reason" label={t("taxEngine.reason")} required error={err("reason")}>
        <Textarea id="ad-reason" rows={2} maxLength={500} value={values.reason} onChange={(event) => set("reason", event.target.value)} />
      </FormField>
      <FormField id="ad-ref" label={t("taxEngine.reference")}>
        <Input id="ad-ref" dir="ltr" maxLength={100} value={values.reference} onChange={(event) => set("reference", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
