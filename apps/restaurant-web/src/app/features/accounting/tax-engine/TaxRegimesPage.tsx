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
  ConfirmDialog,
  FormField,
  IconButton,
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
  FormSheet,
} from "../../../templates/FormSheet";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  COUNTRY_RE,
  pickLabel,
  RATE_TREATMENTS,
  rateBody,
  rateProblems,
  regimeBody,
  regimeProblems,
  TAX_KINDS,
  type RateValues,
  type RegimeValues,
} from "./tax-engine-logic";

import {
  TAXE,
  useAddRate,
  useAssignments,
  useCreateAssignment,
  useDeleteAssignment,
  useDeleteRate,
  useRegime,
  useRegimes,
  useSaveRegime,
  useTemplates,
  type TaxRegime,
} from "./tax-engine.api";

import {
  BranchSelect,
  Empty,
  Panel,
} from "./tax-engine-ui";

import {
  lang,
  useBranchLabel,
  useTx,
} from "./tax-engine-hooks";

/*
 * ==========================================
 * TAX REGIMES — /accounting/tax-regimes
 * ==========================================
 *
 * T2 §5: a regime per country / tax kind with
 * its dated rates (a new rate with the same
 * code ends the open one the day before), and
 * which template a country or branch files
 * with (assignments).
 */
export function TaxRegimesPage() {
  const t = useTx();
  const list = useListUrlState(["tab", "regime"]);
  const tab = list.filters.tab === "assignments" ? "assignments" : "regimes";

  return (
    <section className="space-y-5">
      <PageHeader title={t("taxEngine.regimes.title")} description={t("taxEngine.regimes.description")} />
      <Tabs dir={i18n.dir()} value={tab} onValueChange={(value) => list.setFilters({ tab: value === "regimes" ? null : value, regime: null })}>
        <TabsList aria-label={t("taxEngine.regimes.title")}>
          <TabsTrigger value="regimes">{t("taxEngine.regimes.tab")}</TabsTrigger>
          <TabsTrigger value="assignments">{t("taxEngine.assignments.tab")}</TabsTrigger>
        </TabsList>
      </Tabs>
      {tab === "regimes" ? <Regimes selected={list.filters.regime ?? null} onSelect={(id) => list.setFilter("regime", id)} /> : <Assignments />}
    </section>
  );
}

function Regimes({ selected, onSelect }: { selected: string | null; onSelect: (id: string | null) => void }) {
  const t = useTx();
  const regimes = useRegimes();
  const canManage = useCan(TAXE.templateManage);
  const [editing, setEditing] = useState<TaxRegime | "new" | null>(null);
  const language = lang();

  if (regimes.isPending) return <Skeleton className="h-60 rounded-card" />;
  if (regimes.error) return <AccountingLoadError error={regimes.error} onRetry={() => void regimes.refetch()} />;

  return (
    <div className="space-y-4">
      <Panel
        title={t("taxEngine.regimes.list")}
        action={canManage && (
          <Button size="sm" onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("taxEngine.regimes.new")}
          </Button>
        )}
      >
        {(regimes.data ?? []).length === 0 ? (
          <Empty>{t("taxEngine.regimes.none")}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("taxEngine.name")}</TableHead>
                <TableHead>{t("taxEngine.country")}</TableHead>
                <TableHead>{t("taxEngine.templates.kind")}</TableHead>
                <TableHead>{t("taxEngine.regimes.taxName")}</TableHead>
                <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(regimes.data ?? []).map((row) => (
                <TableRow key={row.id} className={selected === row.id ? "bg-primary-soft/30" : ""}>
                  <TableCell>
                    <button type="button" className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline" onClick={() => onSelect(selected === row.id ? null : row.id)}>
                      {pickLabel(row.name_ar, row.name_en, language)}
                    </button>
                  </TableCell>
                  <TableCell><bdi dir="ltr">{row.country_code}</bdi></TableCell>
                  <TableCell>{t(`taxEngine.kinds.${row.tax_kind}`, { defaultValue: t("taxEngine.kinds.other") })}</TableCell>
                  <TableCell>{pickLabel(row.tax_name_ar, row.tax_name_en, language)}</TableCell>
                  <TableCell className="text-end">{canManage && <Button size="sm" variant="ghost" onClick={() => setEditing(row)}>{t("taxEngine.edit")}</Button>}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Panel>

      {selected && <Rates regimeId={selected} canManage={canManage} />}
      {editing && <RegimeSheet regime={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Rates({ regimeId, canManage }: { regimeId: string; canManage: boolean }) {
  const t = useTx();
  const regime = useRegime(regimeId);
  const remove = useDeleteRate();
  const showError = useAccountingErrorToast();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const language = lang();
  const rates = regime.data?.rates ?? [];

  return (
    <Panel
      title={t("taxEngine.rates.title", { name: regime.data ? pickLabel(regime.data.name_ar, regime.data.name_en, language) : "" })}
      action={canManage && (
        <Button size="sm" variant="outline" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" className="size-4" />
          {t("taxEngine.rates.new")}
        </Button>
      )}
    >
      {regime.isPending ? (
        <Skeleton className="m-4 h-20" />
      ) : rates.length === 0 ? (
        <Empty>{t("taxEngine.rates.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("taxEngine.name")}</TableHead>
              <TableHead>{t("taxEngine.rates.treatment")}</TableHead>
              <TableHead className="text-end">{t("taxEngine.rates.rate")}</TableHead>
              <TableHead>{t("taxEngine.rates.effective")}</TableHead>
              <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rates.map((rate) => (
              <TableRow key={rate.id}>
                <TableCell>{pickLabel(rate.name_ar, rate.name_en, language)}</TableCell>
                <TableCell>{t(`taxEngine.rates.treatments.${rate.treatment}`, { defaultValue: rate.treatment })}</TableCell>
                <TableCell className="text-end"><bdi dir="ltr" className="tabular-nums">{`${Number(rate.rate_value)}%`}</bdi></TableCell>
                <TableCell>
                  {formatDay(rate.effective_from, language)} – {rate.effective_to ? formatDay(rate.effective_to, language) : t("taxEngine.rates.open")}
                </TableCell>
                <TableCell className="text-end">
                  {canManage && (
                    <IconButton size="sm" variant="ghost" aria-label={t("taxEngine.delete")} icon={<Trash2 />} onClick={() => setDeleting(rate.id)} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {adding && <RateSheet regimeId={regimeId} onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("taxEngine.rates.deleteTitle")}
          description={t("taxEngine.rates.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("taxEngine.delete")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync({ regimeId, rateId: deleting });
            toast.success(t("taxEngine.rates.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </Panel>
  );
}

function RegimeSheet({ regime, onClose }: { regime: TaxRegime | null; onClose: () => void }) {
  const t = useTx();
  const save = useSaveRegime();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState<RegimeValues>({
    code: regime?.code ?? "",
    country: regime?.country_code ?? "",
    kind: regime?.tax_kind ?? "vat",
    nameAr: regime?.name_ar ?? "",
    nameEn: regime?.name_en ?? "",
    taxNameAr: regime?.tax_name_ar ?? "",
    taxNameEn: regime?.tax_name_en ?? "",
    authorityAr: regime?.authority_ar ?? "",
    authorityEn: regime?.authority_en ?? "",
    notes: regime?.notes ?? "",
  });
  const [tried, setTried] = useState(false);
  const problems = regimeProblems(values);
  const err = (field: keyof RegimeValues) => (tried && problems[field] ? t(problems[field]!) : undefined);
  const set = (field: keyof RegimeValues, value: string) => setValues((current) => ({ ...current, [field]: value }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={regime ? t("taxEngine.regimes.edit") : t("taxEngine.regimes.new")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: regime?.id, body: regimeBody(values, !regime) });
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {!regime && (
        <div className="grid grid-cols-2 gap-3">
          <FormField id="rg-code" label={t("taxEngine.code")} required error={err("code")}>
            <Input id="rg-code" dir="ltr" maxLength={40} value={values.code} onChange={(event) => set("code", event.target.value.toUpperCase())} />
          </FormField>
          <FormField id="rg-country" label={t("taxEngine.country")} required error={err("country")}>
            <Input id="rg-country" dir="ltr" maxLength={2} value={values.country} onChange={(event) => set("country", event.target.value.toUpperCase())} />
          </FormField>
        </div>
      )}
      {!regime && (
        <FormField id="rg-kind" label={t("taxEngine.templates.kind")} required error={err("kind")}>
          <Select aria-label={t("taxEngine.templates.kind")} dir={i18n.dir()} value={values.kind} onValueChange={(value) => set("kind", value)} options={TAX_KINDS.map((value) => ({ value, label: t(`taxEngine.kinds.${value}`) }))} />
        </FormField>
      )}
      <FormField id="rg-name-ar" label={t("taxEngine.nameAr")} required error={err("nameAr")}>
        <Input id="rg-name-ar" dir="rtl" value={values.nameAr} onChange={(event) => set("nameAr", event.target.value)} />
      </FormField>
      <FormField id="rg-name-en" label={t("taxEngine.nameEn")} required error={err("nameEn")}>
        <Input id="rg-name-en" dir="ltr" value={values.nameEn} onChange={(event) => set("nameEn", event.target.value)} />
      </FormField>
      <FormField id="rg-tax-ar" label={t("taxEngine.regimes.taxNameAr")} required error={err("taxNameAr")}>
        <Input id="rg-tax-ar" dir="rtl" value={values.taxNameAr} onChange={(event) => set("taxNameAr", event.target.value)} />
      </FormField>
      <FormField id="rg-tax-en" label={t("taxEngine.regimes.taxNameEn")} required error={err("taxNameEn")}>
        <Input id="rg-tax-en" dir="ltr" value={values.taxNameEn} onChange={(event) => set("taxNameEn", event.target.value)} />
      </FormField>
      <FormField id="rg-auth-ar" label={t("taxEngine.regimes.authorityAr")}>
        <Input id="rg-auth-ar" dir="rtl" value={values.authorityAr} onChange={(event) => set("authorityAr", event.target.value)} />
      </FormField>
      <FormField id="rg-auth-en" label={t("taxEngine.regimes.authorityEn")}>
        <Input id="rg-auth-en" dir="ltr" value={values.authorityEn} onChange={(event) => set("authorityEn", event.target.value)} />
      </FormField>
      <FormField id="rg-notes" label={t("taxEngine.notes")}>
        <Textarea id="rg-notes" rows={2} value={values.notes} onChange={(event) => set("notes", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function RateSheet({ regimeId, onClose }: { regimeId: string; onClose: () => void }) {
  const t = useTx();
  const add = useAddRate();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState<RateValues>({ code: "", nameAr: "", nameEn: "", treatment: "standard", rate: "", from: "", to: "", source: "" });
  const [tried, setTried] = useState(false);
  const problems = rateProblems(values);
  const err = (field: keyof RateValues) => (tried && problems[field] ? t(problems[field]!) : undefined);
  const set = (field: keyof RateValues, value: string) => setValues((current) => ({ ...current, [field]: value }));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxEngine.rates.new")}
      description={t("taxEngine.rates.hint")}
      submitLabel={t("common.save")}
      isSubmitting={add.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await add.mutateAsync({ regimeId, body: rateBody(values) });
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="rt-code" label={t("taxEngine.code")} required error={err("code")}>
        <Input id="rt-code" dir="ltr" maxLength={40} value={values.code} onChange={(event) => set("code", event.target.value.toUpperCase())} />
      </FormField>
      <FormField id="rt-name-ar" label={t("taxEngine.nameAr")} required error={err("nameAr")}>
        <Input id="rt-name-ar" dir="rtl" value={values.nameAr} onChange={(event) => set("nameAr", event.target.value)} />
      </FormField>
      <FormField id="rt-name-en" label={t("taxEngine.nameEn")} required error={err("nameEn")}>
        <Input id="rt-name-en" dir="ltr" value={values.nameEn} onChange={(event) => set("nameEn", event.target.value)} />
      </FormField>
      <FormField id="rt-treatment" label={t("taxEngine.rates.treatment")} required error={err("treatment")}>
        <Select aria-label={t("taxEngine.rates.treatment")} dir={i18n.dir()} value={values.treatment} onValueChange={(value) => set("treatment", value)} options={RATE_TREATMENTS.map((value) => ({ value, label: t(`taxEngine.rates.treatments.${value}`) }))} />
      </FormField>
      <FormField id="rt-rate" label={t("taxEngine.rates.ratePercent")} required error={err("rate")}>
        <Input id="rt-rate" dir="ltr" inputMode="decimal" value={values.rate} onChange={(event) => set("rate", event.target.value)} />
      </FormField>
      <div className="grid grid-cols-2 gap-3">
        <FormField id="rt-from" label={t("taxEngine.rates.from")} required error={err("from")}>
          <Input id="rt-from" type="date" dir="ltr" value={values.from} onChange={(event) => set("from", event.target.value)} />
        </FormField>
        <FormField id="rt-to" label={t("taxEngine.rates.to")} error={err("to")}>
          <Input id="rt-to" type="date" dir="ltr" value={values.to} onChange={(event) => set("to", event.target.value)} />
        </FormField>
      </div>
      <FormField id="rt-source" label={t("taxEngine.rates.source")}>
        <Input id="rt-source" value={values.source} onChange={(event) => set("source", event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function Assignments() {
  const t = useTx();
  const rows = useAssignments();
  const templates = useTemplates({ status: "active" });
  const canManage = useCan(TAXE.templateManage);
  const remove = useDeleteAssignment();
  const showError = useAccountingErrorToast();
  const branchLabel = useBranchLabel();
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const language = lang();
  const templateName = (code: string) => {
    const row = (templates.data ?? []).find((item) => item.code === code);

    return row ? pickLabel(row.name_ar, row.name_en, language, code) : code;
  };

  if (rows.isPending) return <Skeleton className="h-60 rounded-card" />;
  if (rows.error) return <AccountingLoadError error={rows.error} onRetry={() => void rows.refetch()} />;

  return (
    <Panel
      title={t("taxEngine.assignments.title")}
      action={canManage && (
        <Button size="sm" onClick={() => setAdding(true)}>
          <Plus aria-hidden="true" className="size-4" />
          {t("taxEngine.assignments.new")}
        </Button>
      )}
    >
      <p className="px-4 pt-3 type-caption text-fg-secondary">{t("taxEngine.assignments.hint")}</p>
      {(rows.data ?? []).length === 0 ? (
        <Empty>{t("taxEngine.assignments.none")}</Empty>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("taxEngine.assignments.template")}</TableHead>
              <TableHead>{t("taxEngine.assignments.appliesTo")}</TableHead>
              <TableHead>{t("taxEngine.rates.effective")}</TableHead>
              <TableHead className="text-end"><span className="sr-only">{t("taxEngine.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {(rows.data ?? []).map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  {templateName(row.template_code)}
                  {row.note && <p className="type-caption text-fg-muted">{row.note}</p>}
                </TableCell>
                <TableCell>
                  {row.branch_id ? (
                    <Badge variant="info">{branchLabel(row.branch_id)}</Badge>
                  ) : (
                    <Badge variant="neutral">{t("taxEngine.assignments.country", { country: row.country_code ?? "—" })}</Badge>
                  )}
                </TableCell>
                <TableCell>
                  {formatDay(row.effective_from, language)} – {row.effective_to ? formatDay(row.effective_to, language) : t("taxEngine.rates.open")}
                </TableCell>
                <TableCell className="text-end">
                  {canManage && (
                    <IconButton size="sm" variant="ghost" aria-label={t("taxEngine.delete")} icon={<Trash2 />} onClick={() => setDeleting(row.id)} />
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      {adding && <AssignmentSheet templates={(templates.data ?? []).map((row) => ({ value: row.code, label: pickLabel(row.name_ar, row.name_en, language, row.code) }))} onClose={() => setAdding(false)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("taxEngine.assignments.deleteTitle")}
          description={t("taxEngine.assignments.deleteDescription")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("taxEngine.delete")}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting);
            toast.success(t("taxEngine.assignments.deleted"));
          }}
          onConfirmError={showError}
        />
      )}
    </Panel>
  );
}

function AssignmentSheet({ templates, onClose }: { templates: { value: string; label: string }[]; onClose: () => void }) {
  const t = useTx();
  const create = useCreateAssignment();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState({ template: "", scope: "country" as "country" | "branch", country: "", branch: "", from: "", to: "", note: "" });
  const [tried, setTried] = useState(false);
  const problems: Record<string, string> = {};

  if (!values.template) problems.template = "taxEngine.errors.required";
  if (values.scope === "country" && !COUNTRY_RE.test(values.country)) problems.country = "taxEngine.errors.country";
  if (values.scope === "branch" && !values.branch) problems.branch = "taxEngine.errors.required";
  if (!values.from) problems.from = "taxEngine.errors.required";
  if (values.to && values.from && values.to < values.from) problems.to = "taxEngine.errors.range";

  const err = (field: string) => (tried && problems[field] ? t(problems[field]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxEngine.assignments.new")}
      submitLabel={t("common.save")}
      isSubmitting={create.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync({
            template_code: values.template,
            ...(values.scope === "country" ? { country_code: values.country } : { branch_id: values.branch }),
            effective_from: values.from,
            ...(values.to ? { effective_to: values.to } : {}),
            ...(values.note.trim() ? { note: values.note.trim() } : {}),
          });
          toast.success(t("taxEngine.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="as-template" label={t("taxEngine.assignments.template")} required error={err("template")}>
        <Select aria-label={t("taxEngine.assignments.template")} dir={i18n.dir()} value={values.template} placeholder={t("taxEngine.choose")} onValueChange={(value) => setValues({ ...values, template: value })} options={templates} />
      </FormField>
      <FormField id="as-scope" label={t("taxEngine.assignments.appliesTo")}>
        <Select aria-label={t("taxEngine.assignments.appliesTo")} dir={i18n.dir()} value={values.scope} onValueChange={(value) => setValues({ ...values, scope: value === "branch" ? "branch" : "country" })} options={[{ value: "country", label: t("taxEngine.assignments.byCountry") }, { value: "branch", label: t("taxEngine.assignments.byBranch") }]} />
      </FormField>
      {values.scope === "country" ? (
        <FormField id="as-country" label={t("taxEngine.country")} required error={err("country")}>
          <Input id="as-country" dir="ltr" maxLength={2} value={values.country} onChange={(event) => setValues({ ...values, country: event.target.value.toUpperCase() })} />
        </FormField>
      ) : (
        <FormField id="as-branch" label={t("taxEngine.branch")} required error={err("branch")}>
          <BranchSelect label={t("taxEngine.branch")} withAll={false} value={values.branch} onChange={(id) => setValues({ ...values, branch: id })} />
        </FormField>
      )}
      <div className="grid grid-cols-2 gap-3">
        <FormField id="as-from" label={t("taxEngine.rates.from")} required error={err("from")}>
          <Input id="as-from" type="date" dir="ltr" value={values.from} onChange={(event) => setValues({ ...values, from: event.target.value })} />
        </FormField>
        <FormField id="as-to" label={t("taxEngine.rates.to")} error={err("to")}>
          <Input id="as-to" type="date" dir="ltr" value={values.to} onChange={(event) => setValues({ ...values, to: event.target.value })} />
        </FormField>
      </div>
      <FormField id="as-note" label={t("taxEngine.notes")}>
        <Textarea id="as-note" rows={2} value={values.note} onChange={(event) => setValues({ ...values, note: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}
