import {
  useState,
} from "react";

import {
  Plus,
  Trash2,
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
  Checkbox,
  ConfirmDialog,
  FormField,
  IconButton,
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
  CUSTOMS_TONE,
  CUSTOMS_TREATMENTS,
  customsBody,
  customsProblems,
  DECLARATION_TYPES,
  emptyCustomsLine,
  hasCustomsProblems,
  type CustomsLineValues,
  type CustomsValues,
} from "./tax-engine-logic";

import {
  TAXE,
  useCustoms,
  useCustomsAction,
  useCustomsDetail,
  useDeleteCustoms,
  useSaveCustoms,
  type CustomsDeclaration,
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
 * CUSTOMS DECLARATIONS — /accounting/tax-customs
 * ==========================================
 *
 * T2 §6: the source of the import boxes. No
 * journal entry, no purchase invoice. Import
 * tax is deducted only after the accountant
 * marks the declaration eligible in the
 * return's Input review; deferred import tax
 * shows in its own box and isn't deducted.
 */
export function TaxCustomsPage() {
  const t = useTx();
  const list = useListUrlState(["status", "type", "from", "to"]);
  const { book, bookId, openBooks, setBook } = useBookParam();
  const params = { book_branch_id: bookId ?? undefined, status: list.filters.status, declaration_type: list.filters.type, from: list.filters.from, to: list.filters.to, q: list.search || undefined };
  const rows = useCustoms(params);
  const canManage = useCan(TAXE.customsManage);
  const action = useCustomsAction();
  const remove = useDeleteCustoms();
  const showError = useAccountingErrorToast();
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [confirm, setConfirm] = useState<{ kind: "post" | "delete"; row: CustomsDeclaration } | null>(null);
  const [voiding, setVoiding] = useState<string | null>(null);
  const language = lang();

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("taxEngine.customs.title")}
        description={t("taxEngine.customs.description")}
        actions={canManage && (
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("taxEngine.customs.new")}
          </Button>
        )}
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-end">
        <BookPicker id="customs-book" books={openBooks} value={book} onChange={setBook} />
        <FormField id="customs-q" label={t("taxEngine.search")} className="gap-1 sm:w-56">
          <Input id="customs-q" value={list.search} onChange={(event) => list.setSearch(event.target.value)} />
        </FormField>
        <FormField id="customs-status" label={t("taxEngine.status")} className="gap-1 sm:w-40">
          <Select aria-label={t("taxEngine.status")} dir={i18n.dir()} value={list.filters.status ?? "all"} onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)} options={[{ value: "all", label: t("taxEngine.all") }, ...(["draft", "posted", "voided"] as const).map((value) => ({ value, label: t(`taxEngine.customs.states.${value}`) }))]} />
        </FormField>
        <FormField id="customs-type" label={t("taxEngine.customs.type")} className="gap-1 sm:w-48">
          <Select aria-label={t("taxEngine.customs.type")} dir={i18n.dir()} value={list.filters.type ?? "all"} onValueChange={(value) => list.setFilter("type", value === "all" ? null : value)} options={[{ value: "all", label: t("taxEngine.all") }, ...DECLARATION_TYPES.map((value) => ({ value, label: t(`taxEngine.customs.types.${value}`) }))]} />
        </FormField>
        <FormField id="customs-from" label={t("reports.from")} className="gap-1 sm:w-44">
          <Input id="customs-from" type="date" dir="ltr" value={list.filters.from ?? ""} onChange={(event) => list.setFilter("from", event.target.value || null)} />
        </FormField>
        <FormField id="customs-to" label={t("reports.to")} className="gap-1 sm:w-44">
          <Input id="customs-to" type="date" dir="ltr" value={list.filters.to ?? ""} onChange={(event) => list.setFilter("to", event.target.value || null)} />
        </FormField>
      </div>

      {rows.isPending ? (
        <Skeleton className="h-60 rounded-card" />
      ) : rows.error ? (
        <AccountingLoadError error={rows.error} onRetry={() => void rows.refetch()} />
      ) : (
        <Panel title={t("taxEngine.customs.list")}>
          {(rows.data ?? []).length === 0 ? (
            <Empty>{t("taxEngine.customs.none")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxEngine.customs.number")}</TableHead>
                  <TableHead>{t("taxEngine.customs.type")}</TableHead>
                  <TableHead>{t("taxEngine.customs.supplier")}</TableHead>
                  <TableHead className="text-end">{t("taxEngine.customs.value")}</TableHead>
                  <TableHead className="text-end">{t("taxReturn.tax")}</TableHead>
                  <TableHead>{t("taxEngine.status")}</TableHead>
                  <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(rows.data ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <bdi dir="ltr" className="font-semibold">{row.declaration_no}</bdi>
                      <p className="type-caption text-fg-muted">{formatDay(row.declaration_date, language)}</p>
                    </TableCell>
                    <TableCell>
                      {t(`taxEngine.customs.types.${row.declaration_type}`, { defaultValue: row.declaration_type })}
                      {row.tax_deferred && <Badge variant="info" className="ms-2">{t("taxEngine.customs.deferred")}</Badge>}
                    </TableCell>
                    <TableCell>{row.supplier_name ?? "—"}</TableCell>
                    <TableCell className="text-end"><Amount value={row.total_value ?? null} /></TableCell>
                    <TableCell className="text-end"><Amount value={row.total_tax ?? null} /></TableCell>
                    <TableCell><Badge variant={CUSTOMS_TONE[row.status] ?? "neutral"}>{t(`taxEngine.customs.states.${row.status}`, { defaultValue: row.status })}</Badge></TableCell>
                    <TableCell className="text-end">
                      {canManage && (
                        <div className="flex flex-wrap justify-end gap-2">
                          {row.status === "draft" && <Button size="sm" variant="ghost" onClick={() => setEditing(row.id)}>{t("taxEngine.edit")}</Button>}
                          {row.status === "draft" && <Button size="sm" onClick={() => setConfirm({ kind: "post", row })}>{t("taxEngine.customs.post")}</Button>}
                          {row.status === "draft" && (
                            <IconButton size="sm" variant="ghost" aria-label={t("taxEngine.delete")} icon={<Trash2 />} onClick={() => setConfirm({ kind: "delete", row })} />
                          )}
                          {row.status === "posted" && <Button size="sm" variant="destructive-outline" onClick={() => setVoiding(row.id)}>{t("taxEngine.void")}</Button>}
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {editing && <CustomsSheet id={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={t(`taxEngine.customs.confirm.${confirm.kind}.title`, { number: confirm.row.declaration_no })}
          description={t(`taxEngine.customs.confirm.${confirm.kind}.description`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`taxEngine.customs.confirm.${confirm.kind}.action`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={confirm.kind === "delete" ? "destructive" : "primary"}
          onConfirm={async () => {
            if (confirm.kind === "delete") await remove.mutateAsync(confirm.row.id);
            else await action.mutateAsync({ id: confirm.row.id, action: "post" });

            toast.success(t(`taxEngine.customs.confirm.${confirm.kind}.done`));
          }}
          onConfirmError={showError}
        />
      )}
      {voiding && (
        <ReasonSheet
          title={t("taxEngine.customs.voidTitle")}
          description={t("taxEngine.customs.voidDescription")}
          submitLabel={t("taxEngine.void")}
          destructive
          onClose={() => setVoiding(null)}
          onSubmit={async (reason) => {
            await action.mutateAsync({ id: voiding, action: "void", reason });
            toast.success(t("taxEngine.customs.voidDone"));
          }}
        />
      )}
    </section>
  );
}

const str = (value: unknown) => (value === null || value === undefined ? "" : String(value));

function CustomsSheet({ id, onClose }: { id: string | null; onClose: () => void }) {
  const detail = useCustomsDetail(id);

  if (id && detail.isPending) return null;

  const declaration = detail.data?.declaration;
  const initial: CustomsValues = declaration
    ? {
        number: str(declaration.declaration_no),
        type: str(declaration.declaration_type) || "import",
        date: str(declaration.declaration_date),
        center: str(declaration.customs_center),
        supplier: str(declaration.supplier_name),
        supplierCountry: str(declaration.supplier_country),
        deferred: Boolean(declaration.tax_deferred),
        deferralRef: str(declaration.deferral_decision_ref),
        deferredUntil: str(declaration.deferred_until),
        notes: str(declaration.notes),
        lines: (detail.data?.lines ?? []).map((line) => ({
          description: str(line.description),
          hsCode: str(line.hs_code),
          treatment: str(line.treatment) || "standard",
          taxRate: str(line.tax_rate),
          value: str(line.value),
          duty: str(line.duty_amount),
          tax: str(line.tax_amount),
        })),
      }
    : { number: "", type: "import", date: todayDay(), center: "", supplier: "", supplierCountry: "", deferred: false, deferralRef: "", deferredUntil: "", notes: "", lines: [emptyCustomsLine()] };

  return <CustomsForm id={id} initial={initial} onClose={onClose} />;
}

function CustomsForm({ id, initial, onClose }: { id: string | null; initial: CustomsValues; onClose: () => void }) {
  const t = useTx();
  const save = useSaveCustoms();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState<CustomsValues>(initial);
  const [tried, setTried] = useState(false);
  const problems = customsProblems(values);
  const err = (field: keyof typeof problems.fields) => (tried && problems.fields[field] ? t(problems.fields[field]!) : undefined);
  const set = <K extends keyof CustomsValues>(field: K, value: CustomsValues[K]) => setValues((current) => ({ ...current, [field]: value }));
  const setLine = (index: number, field: keyof CustomsLineValues, value: string) => setValues((current) => ({ ...current, lines: current.lines.map((line, i) => (i === index ? { ...line, [field]: value } : line)) }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={id ? t("taxEngine.customs.edit") : t("taxEngine.customs.new")}
      description={t("taxEngine.customs.formHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (hasCustomsProblems(problems)) return;

        try {
          await save.mutateAsync({ id: id ?? undefined, body: customsBody(values) });
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField id="cu-no" label={t("taxEngine.customs.number")} required error={err("number")}>
          <Input id="cu-no" dir="ltr" maxLength={60} value={values.number} onChange={(event) => set("number", event.target.value)} />
        </FormField>
        <FormField id="cu-type" label={t("taxEngine.customs.type")} required error={err("type")}>
          <Select aria-label={t("taxEngine.customs.type")} dir={i18n.dir()} value={values.type} onValueChange={(value) => set("type", value)} options={DECLARATION_TYPES.map((value) => ({ value, label: t(`taxEngine.customs.types.${value}`) }))} />
        </FormField>
        <FormField id="cu-date" label={t("taxEngine.date")} required error={err("date")}>
          <Input id="cu-date" type="date" dir="ltr" value={values.date} onChange={(event) => set("date", event.target.value)} />
        </FormField>
        <FormField id="cu-center" label={t("taxEngine.customs.center")}>
          <Input id="cu-center" value={values.center} onChange={(event) => set("center", event.target.value)} />
        </FormField>
        <FormField id="cu-supplier" label={t("taxEngine.customs.supplier")}>
          <Input id="cu-supplier" value={values.supplier} onChange={(event) => set("supplier", event.target.value)} />
        </FormField>
        <FormField id="cu-country" label={t("taxEngine.customs.supplierCountry")}>
          <Input id="cu-country" dir="ltr" maxLength={2} value={values.supplierCountry} onChange={(event) => set("supplierCountry", event.target.value.toUpperCase())} />
        </FormField>
      </div>

      {values.type === "import" && (
        <div className="space-y-3 rounded-input border border-border p-3">
          <label className="flex items-center gap-2 type-body-sm">
            <Checkbox checked={values.deferred} onCheckedChange={(checked) => set("deferred", checked === true)} />
            {t("taxEngine.customs.deferredLabel")}
          </label>
          {values.deferred && (
            <div className="grid gap-3 sm:grid-cols-2">
              <FormField id="cu-def-ref" label={t("taxEngine.customs.deferralRef")}>
                <Input id="cu-def-ref" dir="ltr" value={values.deferralRef} onChange={(event) => set("deferralRef", event.target.value)} />
              </FormField>
              <FormField id="cu-def-until" label={t("taxEngine.customs.deferredUntil")}>
                <Input id="cu-def-until" type="date" dir="ltr" value={values.deferredUntil} onChange={(event) => set("deferredUntil", event.target.value)} />
              </FormField>
            </div>
          )}
        </div>
      )}
      {err("deferred") && <p className="type-caption text-danger">{err("deferred")}</p>}

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="type-body-sm font-semibold text-fg">{t("taxEngine.customs.lines")}</h3>
          <Button size="sm" variant="outline" onClick={() => set("lines", [...values.lines, emptyCustomsLine()])}>
            <Plus aria-hidden="true" className="size-4" />
            {t("taxEngine.customs.addLine")}
          </Button>
        </div>
        {err("lines") && <InfoBanner tone="danger" title={err("lines")} />}
        {values.lines.map((line, index) => {
          const lp = tried ? problems.lines[index] ?? {} : {};
          const le = (field: keyof CustomsLineValues) => (lp[field] ? t(lp[field]!) : undefined);

          return (
            <div key={index} className="space-y-3 rounded-input border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="type-caption text-fg-secondary">{t("taxEngine.customs.lineNo", { n: index + 1 })}</span>
                {values.lines.length > 1 && (
                  <IconButton size="sm" variant="ghost" aria-label={t("taxEngine.customs.removeLine")} icon={<Trash2 />} onClick={() => set("lines", values.lines.filter((_, i) => i !== index))} />
                )}
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <FormField id={`cu-l${index}-desc`} label={t("taxEngine.customs.lineDescription")} className="sm:col-span-2">
                  <Input id={`cu-l${index}-desc`} value={line.description} onChange={(event) => setLine(index, "description", event.target.value)} />
                </FormField>
                <FormField id={`cu-l${index}-hs`} label={t("taxEngine.customs.hsCode")}>
                  <Input id={`cu-l${index}-hs`} dir="ltr" value={line.hsCode} onChange={(event) => setLine(index, "hsCode", event.target.value)} />
                </FormField>
                <FormField id={`cu-l${index}-tr`} label={t("taxEngine.rates.treatment")}>
                  <Select aria-label={t("taxEngine.rates.treatment")} dir={i18n.dir()} value={line.treatment} onValueChange={(value) => setLine(index, "treatment", value)} options={CUSTOMS_TREATMENTS.map((value) => ({ value, label: t(`taxEngine.rates.treatments.${value}`) }))} />
                </FormField>
                <FormField id={`cu-l${index}-value`} label={t("taxEngine.customs.value")} required error={le("value")}>
                  <Input id={`cu-l${index}-value`} dir="ltr" inputMode="decimal" value={line.value} onChange={(event) => setLine(index, "value", event.target.value)} />
                </FormField>
                <FormField id={`cu-l${index}-duty`} label={t("taxEngine.customs.duty")} error={le("duty")}>
                  <Input id={`cu-l${index}-duty`} dir="ltr" inputMode="decimal" value={line.duty} onChange={(event) => setLine(index, "duty", event.target.value)} />
                </FormField>
                <FormField id={`cu-l${index}-rate`} label={t("taxEngine.rates.ratePercent")} error={le("taxRate")}>
                  <Input id={`cu-l${index}-rate`} dir="ltr" inputMode="decimal" value={line.taxRate} onChange={(event) => setLine(index, "taxRate", event.target.value)} />
                </FormField>
                <FormField id={`cu-l${index}-tax`} label={t("taxReturn.tax")} description={t("taxEngine.customs.taxHint")} error={le("tax")}>
                  <Input id={`cu-l${index}-tax`} dir="ltr" inputMode="decimal" value={line.tax} onChange={(event) => setLine(index, "tax", event.target.value)} />
                </FormField>
              </div>
            </div>
          );
        })}
      </div>

      <FormField id="cu-notes" label={t("taxEngine.notes")}>
        <Textarea id="cu-notes" rows={2} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
