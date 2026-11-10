import {
  useState,
} from "react";

import {
  FilePlus2,
} from "lucide-react";

import {
  Link,
  useNavigate,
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
  useListUrlState,
} from "../../../lib/use-list-url-state";

import {
  AccountingLoadError,
} from "../components/accounting-load-error";

import {
  useAccountingErrorToast,
} from "../components/use-accounting-error-toast";

import {
  parseTemplateBody,
  STARTER_TEMPLATE,
  pickLabel,
  TEMPLATE_TONE,
  type TemplateStatus,
} from "./tax-engine-logic";

import {
  TAXE,
  useCreateTemplate,
  useTemplates,
} from "./tax-engine.api";

import {
  Empty,
  Panel,
} from "./tax-engine-ui";

import {
  lang,
  useTx,
} from "./tax-engine-hooks";


/*
 * ==========================================
 * TAX RETURN TEMPLATES — /accounting/tax-templates
 * ==========================================
 *
 * T2 §5: a template per country / tax decides
 * the boxes, where each takes its figures,
 * the formulas and the due-date rule. Drafts
 * are edited and tested, then activated (the
 * previous active version is archived).
 */
export function TaxTemplatesPage() {
  const t = useTx();
  const list = useListUrlState(["status", "country"]);
  const status = list.filters.status ?? "";
  const country = list.filters.country ?? "";
  const templates = useTemplates({ status: status || undefined, country_code: country || undefined });
  const canManage = useCan(TAXE.templateManage);
  const [creating, setCreating] = useState(false);
  const language = lang();

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("taxEngine.templates.title")}
        description={t("taxEngine.templates.description")}
        actions={
          canManage && (
            <Button onClick={() => setCreating(true)}>
              <FilePlus2 aria-hidden="true" className="size-4" />
              {t("taxEngine.templates.new")}
            </Button>
          )
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField id="tpl-status" label={t("taxEngine.status")} className="gap-1 sm:w-48">
          <Select
            aria-label={t("taxEngine.status")}
            dir={i18n.dir()}
            value={status || "all"}
            onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
            options={[{ value: "all", label: t("taxEngine.all") }, ...(["draft", "active", "archived"] as const).map((value) => ({ value, label: t(`taxEngine.templates.states.${value}`) }))]}
          />
        </FormField>
        <FormField id="tpl-country" label={t("taxEngine.country")} className="gap-1 sm:w-40">
          <Input id="tpl-country" dir="ltr" maxLength={2} placeholder="JO" value={country} onChange={(event) => list.setFilter("country", event.target.value.toUpperCase() || null)} />
        </FormField>
      </div>

      {templates.isPending ? (
        <Skeleton className="h-60 rounded-card" />
      ) : templates.error ? (
        <AccountingLoadError error={templates.error} onRetry={() => void templates.refetch()} />
      ) : (
        <Panel title={t("taxEngine.templates.list")}>
          {(templates.data ?? []).length === 0 ? (
            <Empty>{t("taxEngine.templates.none")}</Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("taxEngine.name")}</TableHead>
                  <TableHead>{t("taxEngine.country")}</TableHead>
                  <TableHead>{t("taxEngine.templates.kind")}</TableHead>
                  <TableHead>{t("taxEngine.templates.version")}</TableHead>
                  <TableHead>{t("taxEngine.status")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(templates.data ?? []).map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link to={`/accounting/tax-templates/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                        {pickLabel(row.name_ar, row.name_en, language, row.code)}
                      </Link>
                      {row.official_form_code && <p className="type-caption text-fg-muted"><bdi dir="ltr">{row.official_form_code}</bdi></p>}
                    </TableCell>
                    <TableCell><bdi dir="ltr">{row.country_code}</bdi></TableCell>
                    <TableCell>{t(`taxEngine.kinds.${row.tax_kind}`, { defaultValue: t("taxEngine.kinds.other") })}</TableCell>
                    <TableCell className="tabular-nums">{row.version}</TableCell>
                    <TableCell><Badge variant={TEMPLATE_TONE[row.status as TemplateStatus] ?? "neutral"}>{t(`taxEngine.templates.states.${row.status}`, { defaultValue: row.status })}</Badge></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Panel>
      )}

      {creating && <TemplateJsonSheet onClose={() => setCreating(false)} />}
    </section>
  );
}

/*
 * The template body as JSON (boxes, cells,
 * formulas, checks). Create when no id, else
 * replace the draft.
 */
export function TemplateJsonSheet({ id, initial, onClose, onSave }: { id?: string; initial?: Record<string, unknown>; onClose: () => void; onSave?: (body: Record<string, unknown>) => Promise<unknown> }) {
  const t = useTx();
  const navigate = useNavigate();
  const create = useCreateTemplate();
  const showError = useAccountingErrorToast();
  const [text, setText] = useState(() => JSON.stringify(initial ?? STARTER_TEMPLATE, null, 2));
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={id ? t("taxEngine.templates.editTitle") : t("taxEngine.templates.new")}
      description={t("taxEngine.templates.jsonHint")}
      submitLabel={t("common.save")}
      isSubmitting={busy}
      isDirty
      size="lg"
      onSubmit={async () => {
        const parsed = parseTemplateBody(text);

        if ("error" in parsed) {
          setProblem(parsed.error);

          return;
        }

        setProblem(null);
        setBusy(true);

        try {
          if (onSave) {
            await onSave(parsed.body);
          } else {
            const made = await create.mutateAsync(parsed.body);

            if (made?.id) navigate(`/accounting/tax-templates/${made.id}`);
          }

          toast.success(t("taxEngine.templates.saved"));
          onClose();
        } catch (error) {
          showError(error);
        } finally {
          setBusy(false);
        }
      }}
    >
      <FormField id="tpl-json" label={t("taxEngine.templates.body")} required error={problem ? t(problem) : undefined}>
        <Textarea id="tpl-json" dir="ltr" rows={22} spellCheck={false} className="font-mono text-xs" value={text} onChange={(event) => setText(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}
