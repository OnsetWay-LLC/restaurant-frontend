import {
  useState,
} from "react";

import {
  Upload,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  ColorField,
  FormField,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Switch,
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
  useBranchContext,
} from "../../../branch/branch-context";

import {
  Pager,
} from "../../../templates/Pager";

import {
  FILE_FORMATS,
  PAPER_SIZES,
  RPT,
  isHexColor,
  logoProblem,
} from "./centre-logic";

import {
  useBranding,
  useOutputCapabilities,
  useOutputSettings,
  usePrintLog,
  useSaveBranding,
  useSaveOutputSettings,
  useUploadLogo,
  type BrandingRow,
} from "./centre.api";

import {
  Panel,
} from "./centre-ui";

import {
  forgetReportPaper,
} from "../../../lib/report-paper";

/*
 * ==========================================
 * LETTERHEAD & OUTPUT — /reports/letterhead
 * (R1 §4–5, N3 §1, T1 §1)
 * ==========================================
 *
 * The header every printed report carries
 * (company, or a branch overriding it), the
 * enabled file formats, the PDF engine state,
 * and the print log.
 */
const TEXT_FIELDS = ["org_name", "org_name_ar", "address", "address_ar", "phone", "email", "tax_number", "footer_note", "copyright_text"] as const;

type TextField = (typeof TEXT_FIELDS)[number];

type Draft = Record<TextField, string> & { accent_color: string; paper_size: string; show_printed_by: boolean };

function draftOf(row: BrandingRow | null | undefined, inheritedPaper?: string | null): Draft {
  const draft = {} as Draft;

  for (const field of TEXT_FIELDS) draft[field] = String(row?.[field] ?? "");

  draft.accent_color = row?.accent_color ?? "#1F4E79";
  draft.paper_size = row?.paper_size ?? inheritedPaper ?? "A4";
  draft.show_printed_by = row?.show_printed_by !== false;

  return draft;
}

function BrandingPanel({ canManage }: { canManage: boolean }) {
  const { t } = useTranslation("restaurant/reports");
  const { branches } = useBranchContext();
  const branding = useBranding();
  const save = useSaveBranding();
  const upload = useUploadLogo();
  const showError = useErrorToast();
  const [branchId, setBranchId] = useState("");
  const row = branchId ? (branding.data?.branches.find((entry) => entry.branch_id === branchId) ?? null) : (branding.data?.company ?? null);
  const [edits, setDraft] = useState<Draft | null>(null);
  const draft = edits ?? draftOf(row, branchId ? branding.data?.company?.paper_size : null);

  if (branding.isPending) return <Skeleton className="h-64 w-full" />;
  if (branding.isError) return <QueryErrorState error={branding.error} onRetry={() => void branding.refetch()} />;

  const set = <K extends keyof Draft>(field: K, value: Draft[K]) => setDraft({ ...draft, [field]: value });
  const colorBad = !isHexColor(draft.accent_color);

  return (
    <Panel title={t("letterhead.title")} description={t("letterhead.description")}>
      <div className="w-full sm:max-w-xs">
        <Select
          aria-label={t("letterhead.scope")}
          dir={i18n.dir()}
          value={branchId || "company"}
          onValueChange={(value) => {
            setBranchId(value === "company" ? "" : value);
            setDraft(null);
          }}
          options={[{ value: "company", label: t("letterhead.company") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
        />
      </div>
      {branchId && <p className="type-caption text-fg-secondary">{t("letterhead.branchHint")}</p>}
      <fieldset disabled={!canManage} className="grid gap-4 sm:grid-cols-2">
        {TEXT_FIELDS.map((field) => (
          <FormField key={field} id={`lh-${field}`} label={t(`letterhead.fields.${field}`)}>
            {field === "footer_note" || field.startsWith("address") ? (
              <Textarea id={`lh-${field}`} rows={2} maxLength={500} dir={field.endsWith("_ar") ? "rtl" : undefined} value={draft[field]} onChange={(event) => set(field, event.target.value)} />
            ) : (
              <Input id={`lh-${field}`} dir={field === "email" || field === "phone" || field === "tax_number" ? "ltr" : field.endsWith("_ar") ? "rtl" : undefined} value={draft[field]} onChange={(event) => set(field, event.target.value)} />
            )}
          </FormField>
        ))}
        <ColorField label={t("letterhead.fields.accent_color")} pickLabel={t("letterhead.pickColor")} invalidLabel={t("letterhead.colorError")} value={draft.accent_color} disabled={!canManage} onChange={(value) => set("accent_color", value)} />
        <FormField id="lh-paper" label={t("letterhead.fields.paper_size")} description={t("letterhead.paperHint")}>
          <Select aria-label={t("letterhead.fields.paper_size")} dir={i18n.dir()} value={draft.paper_size} onValueChange={(value) => set("paper_size", value)} options={PAPER_SIZES.map((value) => ({ value, label: value }))} />
        </FormField>
        <label className="flex items-center justify-between gap-3 rounded-card border border-border p-3 type-body-sm text-fg sm:col-span-2">
          {t("letterhead.fields.show_printed_by")}
          <Switch checked={draft.show_printed_by} onCheckedChange={(checked) => set("show_printed_by", checked)} />
        </label>
      </fieldset>
      {canManage && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex cursor-pointer items-center gap-2 type-body-sm text-primary">
            <Upload aria-hidden="true" className="size-4" />
            {row?.logo_url || row?.has_logo ? t("letterhead.replaceLogo") : t("letterhead.uploadLogo")}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];

                event.target.value = "";

                if (!file) return;

                const problem = logoProblem(file);

                if (problem) {
                  toast.error(t(`letterhead.logoErrors.${problem}`));

                  return;
                }

                void upload
                  .mutateAsync({ file, branchId: branchId || null })
                  .then(() => toast.success(t("letterhead.logoSaved")))
                  .catch(showError);
              }}
            />
          </label>
          <div className="flex gap-2">
            {(row?.logo_url || row?.has_logo) && (
              <Button
                variant="ghost"
                disabled={save.isPending}
                onClick={() => {
                  void save
                    .mutateAsync({ branch_id: branchId || null, clear_logo: true })
                    .then(() => toast.success(t("letterhead.logoCleared")))
                    .catch(showError);
                }}
              >
                {t("letterhead.clearLogo")}
              </Button>
            )}
            <Button
              disabled={save.isPending || colorBad}
              onClick={() => {
                void save
                  .mutateAsync({ branch_id: branchId || null, ...draft })
                  .then(() => {
                    forgetReportPaper();
                    toast.success(t("letterhead.saved"));
                  })
                  .catch(showError);
              }}
            >
              {t("common.save")}
            </Button>
          </div>
        </div>
      )}
    </Panel>
  );
}

function OutputPanel() {
  const { t } = useTranslation("restaurant/reports");
  const canConfigure = useCan(RPT.outputConfigure);
  const settings = useOutputSettings();
  const capabilities = useOutputCapabilities();
  const save = useSaveOutputSettings();
  const showError = useErrorToast();
  const enabled = settings.data?.enabled_formats ?? [...FILE_FORMATS];
  const engine = capabilities.data?.pdf_engine;

  const put = (body: { enabled_formats?: string[]; pdf_html_fallback?: boolean }) => {
    void save
      .mutateAsync(body)
      .then(() => toast.success(t("output.saved")))
      .catch(showError);
  };

  return (
    <Panel title={t("output.title")} description={t("output.description")}>
      {engine && (
        <p className="type-body-sm text-fg">
          {t("output.engine")}{" "}
          <span className="font-semibold">{engine.active ? t(`output.engines.${engine.active}`, { defaultValue: engine.active }) : t("output.engines.none")}</span>
        </p>
      )}
      <div className="flex flex-wrap gap-4">
        {FILE_FORMATS.map((format) => (
          <label key={format} className="inline-flex items-center gap-2 type-body-sm text-fg">
            <Checkbox
              checked={enabled.includes(format)}
              disabled={!canConfigure || save.isPending || (enabled.length === 1 && enabled.includes(format))}
              onCheckedChange={(checked) => put({ enabled_formats: checked === true ? [...enabled, format] : enabled.filter((value) => value !== format) })}
            />
            {t(`centre.formats.${format}`)}
          </label>
        ))}
      </div>
      <label className="flex items-center justify-between gap-3 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("output.htmlFallback")}
          <span className="block type-caption text-fg-secondary">{t("output.htmlFallbackHint")}</span>
        </span>
        <Switch checked={Boolean(settings.data?.pdf_html_fallback)} disabled={!canConfigure || save.isPending} onCheckedChange={(checked) => put({ pdf_html_fallback: checked })} />
      </label>
    </Panel>
  );
}

function PrintLogPanel() {
  const { t } = useTranslation("restaurant/reports");
  const language = i18n.resolvedLanguage ?? "en";
  const [page, setPage] = useState(1);
  const log = usePrintLog(page, 20);
  const rows = log.data?.items ?? [];

  return (
    <Panel title={t("printLog.title")} description={t("printLog.description")}>
      {log.isPending ? (
        <Skeleton className="h-32 w-full" />
      ) : log.isError ? (
        <QueryErrorState error={log.error} onRetry={() => void log.refetch()} />
      ) : !rows.length ? (
        <p className="type-body-sm text-fg-secondary">{t("printLog.empty")}</p>
      ) : (
        <div className="space-y-3">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("printLog.when")}</TableHead>
                  <TableHead>{t("printLog.report")}</TableHead>
                  <TableHead>{t("printLog.format")}</TableHead>
                  <TableHead>{t("printLog.by")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row, index) => (
                  <TableRow key={String(row.id ?? index)}>
                    <TableCell>{typeof row.created_at === "string" ? formatDateTime(row.created_at, language) : "—"}</TableCell>
                    <TableCell><bdi>{String((language.startsWith("ar") ? row.title_ar : row.title) ?? row.title ?? "—")}</bdi></TableCell>
                    <TableCell>{typeof row.format === "string" ? t(`centre.formats.${row.format}`, { defaultValue: row.format }) : "—"}</TableCell>
                    <TableCell>{String(row.printed_by_name ?? row.user_name ?? "—")}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          <Pager page={page} pageCount={Math.max(1, Math.ceil((log.data?.total ?? 0) / 20))} onPageChange={setPage} />
        </div>
      )}
    </Panel>
  );
}

export function LetterheadPage() {
  const { t } = useTranslation("restaurant/reports");
  const canManage = useCan(RPT.brandingManage);

  return (
    <section className="space-y-5">
      <PageHeader title={t("letterhead.pageTitle")} description={t("letterhead.pageDescription")} />
      <BrandingPanel canManage={canManage} />
      <OutputPanel />
      <PrintLogPanel />
    </section>
  );
}
