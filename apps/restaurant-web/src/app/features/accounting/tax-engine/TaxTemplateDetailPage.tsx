import {
  useState,
} from "react";

import {
  CheckCircle2,
  Copy,
  FlaskConical,
  ShieldCheck,
  TriangleAlert,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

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
  Amount,
} from "../components/accounting-ui";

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
  cloneBody,
  cloneProblems,
  editableTemplate,
  issueCounts,
  parseSampleFacts,
  pickLabel,
  TEMPLATE_TONE,
  templateActions,
  VERIFICATION_TONE,
  type TemplateStatus,
  type Verification,
} from "./tax-engine-logic";

import {
  TAXE,
  useCloneTemplate,
  useDeleteTemplate,
  usePreviewTemplate,
  useTemplate,
  useTemplateState,
  useUpdateTemplate,
  useValidateTemplate,
  type TemplateIssue,
  type TemplatePreview,
} from "./tax-engine.api";

import {
  Empty,
  Fact,
  Panel,
} from "./tax-engine-ui";

import {
  lang,
  useTx,
} from "./tax-engine-hooks";

import {
  TemplateJsonSheet,
} from "./TaxTemplatesPage";

/*
 * ==========================================
 * TAX TEMPLATE — /accounting/tax-templates/:id
 * ==========================================
 *
 * T2 §5: boxes with their official number,
 * verification tag (official text / sample
 * return / user) and cell source; checks;
 * Validate (no save), Try (on the books of a
 * period or on invented sample figures),
 * Clone, Activate / Archive, delete a draft.
 */
export function TaxTemplateDetailPage() {
  const t = useTx();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const template = useTemplate(id);
  const canManage = useCan(TAXE.templateManage);
  const validate = useValidateTemplate();
  const update = useUpdateTemplate();
  const state = useTemplateState();
  const remove = useDeleteTemplate();
  const showError = useAccountingErrorToast();
  const [issues, setIssues] = useState<TemplateIssue[] | null>(null);
  const [sheet, setSheet] = useState<"edit" | "clone" | "preview" | null>(null);
  const [confirm, setConfirm] = useState<"activate" | "archive" | "delete" | null>(null);
  const language = lang();

  if (template.isPending) return <Skeleton className="h-96 rounded-card" />;
  if (!template.data) return <AccountingLoadError error={template.error ?? new Error("Not found")} onRetry={() => void template.refetch()} />;

  const tpl = template.data.template;
  const shownIssues = issues ?? template.data.issues ?? [];
  const counts = issueCounts(shownIssues);
  const actions = templateActions(tpl.status, canManage);
  const boxes = [...(tpl.boxes ?? [])].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));

  return (
    <section className="space-y-5">
      <PageHeader
        title={pickLabel(tpl.name_ar, tpl.name_en, language, tpl.code)}
        description={t("taxEngine.templates.detailDescription")}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              isLoading={validate.isPending}
              onClick={() => {
                validate.mutate(
                  { id: tpl.id },
                  {
                    onSuccess: (result) => {
                      setIssues(result.issues ?? []);
                      toast[result.valid ? "success" : "error"](result.valid ? t("taxEngine.templates.valid") : t("taxEngine.templates.invalid"));
                    },
                    onError: showError,
                  },
                );
              }}
            >
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t("taxEngine.templates.validate")}
            </Button>
            {actions.preview && (
              <Button variant="outline" onClick={() => setSheet("preview")}>
                <FlaskConical aria-hidden="true" className="size-4" />
                {t("taxEngine.templates.try")}
              </Button>
            )}
            {actions.edit && <Button variant="outline" onClick={() => setSheet("edit")}>{t("taxEngine.edit")}</Button>}
            {actions.clone && (
              <Button variant="outline" onClick={() => setSheet("clone")}>
                <Copy aria-hidden="true" className="size-4" />
                {t("taxEngine.templates.clone")}
              </Button>
            )}
            {actions.activate && <Button onClick={() => setConfirm("activate")}>{t("taxEngine.templates.activate")}</Button>}
            {actions.archive && <Button variant="outline" onClick={() => setConfirm("archive")}>{t("taxEngine.templates.archive")}</Button>}
            {actions.remove && <Button variant="destructive-outline" onClick={() => setConfirm("delete")}>{t("taxEngine.delete")}</Button>}
          </div>
        }
      />

      <dl className="grid grid-cols-2 gap-3 rounded-card border border-border bg-surface p-4 sm:grid-cols-4">
        <Fact label={t("taxEngine.status")} value={<Badge variant={TEMPLATE_TONE[tpl.status as TemplateStatus] ?? "neutral"}>{t(`taxEngine.templates.states.${tpl.status}`, { defaultValue: tpl.status })}</Badge>} />
        <Fact label={t("taxEngine.country")} value={<bdi dir="ltr">{tpl.country_code}</bdi>} />
        <Fact label={t("taxEngine.templates.version")} value={tpl.version} />
        <Fact label={t("taxEngine.templates.kind")} value={t(`taxEngine.kinds.${tpl.tax_kind}`, { defaultValue: t("taxEngine.kinds.other") })} />
        <Fact label={t("taxEngine.templates.officialForm")} value={tpl.official_form_code ? <bdi dir="ltr">{tpl.official_form_code}</bdi> : "—"} />
        <Fact label={t("taxEngine.templates.periodMonths")} value={tpl.period_months ? t("taxEngine.templates.months", { count: tpl.period_months }) : t("taxEngine.templates.periodFromSettings")} />
        <Fact label={t("taxEngine.templates.dueRule")} value={tpl.due_date_rule?.type ? t(`taxEngine.templates.dueRules.${String(tpl.due_date_rule.type)}`, { months: tpl.due_date_rule.months ?? 0, days: tpl.due_date_rule.days ?? 0, defaultValue: "—" }) : "—"} />
        <Fact label={t("taxEngine.templates.boxCount")} value={boxes.length} />
      </dl>

      {shownIssues.length > 0 ? (
        <Panel title={t("taxEngine.templates.issues", { errors: counts.errors, warnings: counts.warnings })}>
          <ul className="divide-y divide-border">
            {shownIssues.map((issue, index) => (
              <li key={`${issue.code}-${index}`} className="flex items-start gap-2 px-4 py-2 type-body-sm">
                <TriangleAlert aria-hidden="true" className={`mt-0.5 size-4 shrink-0 ${issue.severity === "error" ? "text-danger" : "text-warning"}`} />
                <span>
                  {issue.box && <bdi dir="ltr" className="me-2 font-mono">{issue.box}</bdi>}
                  {t(`taxEngine.issues.${issue.code}`, { defaultValue: issue.message })}
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      ) : (
        issues && <InfoBanner tone="success" icon={<CheckCircle2 />} title={t("taxEngine.templates.valid")} />
      )}

      <Panel title={t("taxEngine.templates.boxes")}>
        {boxes.length === 0 ? (
          <Empty>{t("taxEngine.templates.noBoxes")}</Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-20">{t("taxReturn.box")}</TableHead>
                <TableHead>{t("taxReturn.item")}</TableHead>
                <TableHead>{t("taxEngine.templates.section")}</TableHead>
                <TableHead>{t("taxReturn.value")}</TableHead>
                <TableHead>{t("taxReturn.tax")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {boxes.map((box) => {
                const verification = box.verification as Verification | null | undefined;

                return (
                  <TableRow key={box.key}>
                    <TableCell><bdi dir="ltr" className="font-mono">{box.official_no ?? box.key}</bdi></TableCell>
                    <TableCell>
                      <p className="flex flex-wrap items-center gap-2 type-body-sm text-fg">
                        {pickLabel(box.label_ar, box.label_en, language, box.key)}
                        {verification && VERIFICATION_TONE[verification] && <Badge variant={VERIFICATION_TONE[verification]}>{t(`taxReturn.verification.${verification}`)}</Badge>}
                      </p>
                      {box.memo && <p className="type-caption text-fg-muted">{box.memo}</p>}
                    </TableCell>
                    <TableCell>{t(`taxReturn.sections.${box.section}`, { defaultValue: box.section })}</TableCell>
                    <TableCell><CellSummary cell={box.value} /></TableCell>
                    <TableCell><CellSummary cell={box.tax} /></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Panel>

      {(tpl.checks ?? []).length > 0 && (
        <Panel title={t("taxEngine.templates.checks")}>
          <ul className="divide-y divide-border">
            {(tpl.checks ?? []).map((check) => (
              <li key={check.code} className="flex flex-wrap items-center gap-2 px-4 py-2 type-body-sm">
                {pickLabel(check.message_ar, check.message_en, language)}
                {check.blocking && <Badge variant="danger">{t("taxEngine.templates.blocking")}</Badge>}
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {sheet === "edit" && (
        <TemplateJsonSheet
          id={tpl.id}
          initial={editableTemplate(tpl as unknown as Record<string, unknown>)}
          onClose={() => setSheet(null)}
          onSave={(body) => update.mutateAsync({ id: tpl.id, body })}
        />
      )}
      {sheet === "clone" && <CloneSheet id={tpl.id} onClose={() => setSheet(null)} onDone={(newId) => navigate(`/accounting/tax-templates/${newId}`)} />}
      {sheet === "preview" && <PreviewSheet id={tpl.id} onClose={() => setSheet(null)} />}

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={t(`taxEngine.templates.confirm.${confirm}.title`)}
          description={t(`taxEngine.templates.confirm.${confirm}.description`)}
          cancelLabel={t("common.cancel")}
          confirmLabel={t(`taxEngine.templates.confirm.${confirm}.action`)}
          confirmLoadingLabel={t("common.saving")}
          confirmVariant={confirm === "delete" ? "destructive" : "primary"}
          onConfirm={async () => {
            if (confirm === "delete") {
              await remove.mutateAsync(tpl.id);
              toast.success(t("taxEngine.templates.deleted"));
              navigate("/accounting/tax-templates");

              return;
            }

            await state.mutateAsync({ id: tpl.id, action: confirm });
            toast.success(t(`taxEngine.templates.confirm.${confirm}.done`));
          }}
          onConfirmError={showError}
        />
      )}
    </section>
  );
}

function CellSummary({ cell }: { cell: { kind: string; source?: string; expr?: string } | null | undefined }) {
  const t = useTx();

  if (!cell) return <span className="text-fg-muted">—</span>;

  return (
    <div className="flex flex-col gap-0.5">
      <span className="type-caption text-fg-secondary">{t(`taxEngine.cellKinds.${cell.kind}`, { defaultValue: t("taxEngine.cellKinds.other") })}</span>
      {cell.expr && <bdi dir="ltr" className="font-mono text-xs text-fg-muted">{cell.expr}</bdi>}
    </div>
  );
}

function CloneSheet({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: (id: string) => void }) {
  const t = useTx();
  const clone = useCloneTemplate();
  const showError = useAccountingErrorToast();
  const [values, setValues] = useState({ newCode: "", nameAr: "", nameEn: "", country: "" });
  const [tried, setTried] = useState(false);
  const problems = cloneProblems(values);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxEngine.templates.clone")}
      description={t("taxEngine.templates.cloneHint")}
      submitLabel={t("taxEngine.templates.clone")}
      isSubmitting={clone.isPending}
      isDirty={Object.values(values).some(Boolean)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const made = await clone.mutateAsync({ id, body: cloneBody(values) });

          toast.success(t("taxEngine.templates.cloned"));
          onClose();

          if (made?.id) onDone(made.id);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="clone-code" label={t("taxEngine.templates.newCode")} description={t("taxEngine.templates.newCodeHint")} error={tried && problems.newCode ? t(problems.newCode) : undefined}>
        <Input id="clone-code" dir="ltr" maxLength={40} value={values.newCode} onChange={(event) => setValues({ ...values, newCode: event.target.value.toUpperCase() })} />
      </FormField>
      <FormField id="clone-name-ar" label={t("taxEngine.nameAr")}>
        <Input id="clone-name-ar" dir="rtl" value={values.nameAr} onChange={(event) => setValues({ ...values, nameAr: event.target.value })} />
      </FormField>
      <FormField id="clone-name-en" label={t("taxEngine.nameEn")}>
        <Input id="clone-name-en" dir="ltr" value={values.nameEn} onChange={(event) => setValues({ ...values, nameEn: event.target.value })} />
      </FormField>
      <FormField id="clone-country" label={t("taxEngine.country")} error={tried && problems.country ? t(problems.country) : undefined}>
        <Input id="clone-country" dir="ltr" maxLength={2} value={values.country} onChange={(event) => setValues({ ...values, country: event.target.value.toUpperCase() })} />
      </FormField>
    </FormSheet>
  );
}

function PreviewSheet({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useTx();
  const preview = usePreviewTemplate();
  const showError = useAccountingErrorToast();
  const { openBooks, book } = useBookParam();
  const [mode, setMode] = useState<"books" | "sample">("books");
  const [bookId, setBookId] = useState(book?.branchId ?? "");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [facts, setFacts] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [result, setResult] = useState<TemplatePreview | null>(null);
  const language = lang();

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("taxEngine.templates.try")}
      description={t("taxEngine.templates.tryHint")}
      submitLabel={t("taxEngine.templates.run")}
      isSubmitting={preview.isPending}
      isDirty={false}
      size="lg"
      onSubmit={async () => {
        setProblem(null);

        if (!from || !to) {
          setProblem("taxEngine.errors.period");

          return;
        }

        const body: Record<string, unknown> = { from, to, ...(bookId ? { book_branch_id: bookId } : {}) };

        if (mode === "sample") {
          const parsed = parseSampleFacts(facts);

          if ("error" in parsed) {
            setProblem(parsed.error);

            return;
          }

          if (parsed.facts) body.sample_facts = parsed.facts;
        }

        try {
          setResult(await preview.mutateAsync({ id, body }));
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="prev-mode" label={t("taxEngine.templates.tryOn")}>
        <Select aria-label={t("taxEngine.templates.tryOn")} dir={i18n.dir()} value={mode} onValueChange={(value) => setMode(value === "sample" ? "sample" : "books")} options={[{ value: "books", label: t("taxEngine.templates.onBooks") }, { value: "sample", label: t("taxEngine.templates.onSample") }]} />
      </FormField>
      {openBooks.length > 1 && (
        <FormField id="prev-book" label={t("taxEngine.book")}>
          <Select aria-label={t("taxEngine.book")} dir={i18n.dir()} value={bookId} onValueChange={setBookId} options={openBooks.map((row) => ({ value: row.branchId, label: row.branchName }))} />
        </FormField>
      )}
      <div className="grid grid-cols-2 gap-3">
        <FormField id="prev-from" label={t("reports.from")} required>
          <Input id="prev-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
        </FormField>
        <FormField id="prev-to" label={t("reports.to")} required>
          <Input id="prev-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
        </FormField>
      </div>
      {mode === "sample" && (
        <FormField id="prev-facts" label={t("taxEngine.templates.sampleFacts")} description={t("taxEngine.templates.sampleFactsHint")}>
          <Textarea id="prev-facts" dir="ltr" rows={6} className="font-mono text-xs" value={facts} onChange={(event) => setFacts(event.target.value)} />
        </FormField>
      )}
      {problem && <p className="type-caption text-danger">{t(problem)}</p>}
      {result && (
        <div className="space-y-2">
          <p className="flex flex-wrap items-center gap-2 type-body-sm">
            <Badge variant={result.result.complete ? "success" : "warning"}>{result.result.complete ? t("taxReturn.complete") : t("taxReturn.incomplete")}</Badge>
            {t("taxReturn.netPayable")}: <Amount value={result.result.net_payable} strong />
          </p>
          {(result.issues ?? []).map((issue, index) => (
            <p key={`${issue.code}-${index}`} className={`type-caption ${issue.severity === "error" ? "text-danger" : "text-warning"}`}>{t(`taxEngine.issues.${issue.code}`, { defaultValue: issue.message })}</p>
          ))}
          {(result.result.warnings ?? []).map((warning) => (
            <p key={warning.code} className="type-caption text-warning">{t(`taxReturn.warnings.${warning.code}`, { defaultValue: warning.message })}</p>
          ))}
          <div className="overflow-x-auto rounded-input border border-border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxReturn.box")}</TableHead>
                  <TableHead className="text-end">{t("taxReturn.value")}</TableHead>
                  <TableHead className="text-end">{t("taxReturn.tax")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {result.result.boxes.map((box) => (
                  <TableRow key={box.key}>
                    <TableCell>
                      <bdi dir="ltr" className="me-2 font-mono">{box.official_no ?? box.key}</bdi>
                      <span className="type-caption text-fg-secondary">{pickLabel(box.label_ar, box.label_en, language, box.label ?? "")}</span>
                    </TableCell>
                    <TableCell className="text-end"><Amount value={box.value?.amount ?? null} /></TableCell>
                    <TableCell className="text-end"><Amount value={box.tax?.amount ?? null} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      )}
    </FormSheet>
  );
}
