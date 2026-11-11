import {
  useState,
} from "react";

import {
  Hash,
  History,
  Pencil,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  mapServerError,
  type FormAlert,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  useNumberingHistory,
  useNumberingSettings,
  useSaveNumbering,
} from "../../reports/centre/centre.api";

import {
  DIGITS_MAX,
  DIGITS_MIN,
  DOC_NUMBERING,
  draftOf,
  numberingChanges,
  numberingProblems,
  numberingYearScope,
  previewNumber,
  yearScopedChanges,
  type NumberingDraft,
  type NumberingSetting,
} from "../../reports/centre/numbering-glue-logic";

/*
 * ==========================================
 * DOCUMENT NUMBERING — /settings/document-numbering
 * (R2 §5, Z1 §3)
 * ==========================================
 *
 * The prefix, digits and next number of each
 * document type, per year. Central numbering is
 * on by default, so the shape of numbers may
 * change. While a module isn't wired yet
 * (`wired=false`) prefix and digits apply later
 * and the preview is only a hint.
 */
function labelOf(setting: NumberingSetting, language: string, t: (key: string, options?: Record<string, unknown>) => string): string {
  const own = language.startsWith("ar") ? setting.label_ar || setting.label_en : setting.label_en || setting.label_ar;

  return own || t(`numbering.types.${setting.doc_type}`, { defaultValue: t("numbering.unknownType") });
}

function EditSheet({ setting, year, onClose }: { setting: NumberingSetting; year: number; onClose: () => void }) {
  const { t } = useTranslation("restaurant/settings");
  const language = i18n.resolvedLanguage ?? "en";
  const save = useSaveNumbering();
  const [draft, setDraft] = useState<NumberingDraft>(draftOf(setting));
  const [tried, setTried] = useState(false);
  const [alert, setAlert] = useState<FormAlert | null>(null);
  const [serverField, setServerField] = useState<Partial<Record<keyof NumberingDraft, string>>>({});
  const scopedYear = numberingYearScope(setting, year, new Date().getFullYear());
  const allProblems = numberingProblems(draft, setting);
  const problems = scopedYear ? (allProblems.next_number ? { next_number: allProblems.next_number } : {}) : allProblems;
  const changes = scopedYear ? yearScopedChanges(numberingChanges(draft, setting)) : numberingChanges(draft, setting);
  const set = (field: keyof NumberingDraft, value: string) => {
    setDraft((current) => ({ ...current, [field]: value }));
    setServerField((current) => ({ ...current, [field]: undefined }));
  };
  const errorOf = (field: keyof NumberingDraft) => serverField[field] ?? (tried && problems[field] ? t(`numbering.errors.${problems[field]}`, { min: DIGITS_MIN, max: DIGITS_MAX, last: setting.last_number ?? 0 }) : undefined);
  const preview = previewNumber(draft.prefix, setting.year, Number(draft.digits) || DIGITS_MIN, Number(draft.next_number) || 1, setting.reset_frequency === "yearly");

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("numbering.editTitle", { type: labelOf(setting, language, t) })}
      description={t("numbering.editHint")}
      submitLabel={t("numbering.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(changes)}
      submitDisabled={!changes}
      alert={alert}
      size="sm"
      onSubmit={async () => {
        setTried(true);
        setAlert(null);

        if (Object.keys(problems).length || !changes) return;

        try {
          await save.mutateAsync({ docType: setting.doc_type, body: changes, year: scopedYear });
          toast.success(t("numbering.saved"));
          onClose();
        } catch (error) {
          const mapped = mapServerError<keyof NumberingDraft>(error, {
            NEXT_NUMBER_BELOW_USED: "next_number",
            NUMBER_TOO_LARGE_FOR_DIGITS: "next_number",
            DIGITS_TOO_SMALL: "digits",
            PREFIX_TAKEN: "prefix",
          });

          if (mapped.field) setServerField({ [mapped.field.name]: t(mapped.field.messageKey, { ns: "errors" }) });
          else setAlert(mapped.alert ?? null);
        }
      }}
    >
      <div className="space-y-4">
        {!setting.wired && <InfoBanner tone="warning" title={t("numbering.notWired")} description={t("numbering.notWiredHint")} />}
        {scopedYear && <InfoBanner tone="info" title={t("numbering.yearScoped", { year: scopedYear })} description={t("numbering.yearScopedHint")} />}
        <FormField id="num-prefix" label={t("numbering.prefix")} required error={errorOf("prefix")} description={t("numbering.prefixHint")}>
          <Input id="num-prefix" dir="ltr" maxLength={6} autoComplete="off" disabled={Boolean(scopedYear)} value={draft.prefix} onChange={(event) => set("prefix", event.target.value.toUpperCase())} />
        </FormField>
        <FormField id="num-digits" label={t("numbering.digits")} required error={errorOf("digits")} description={t("numbering.digitsHint", { min: DIGITS_MIN, max: DIGITS_MAX })}>
          <Input id="num-digits" type="number" dir="ltr" min={DIGITS_MIN} max={DIGITS_MAX} disabled={Boolean(scopedYear)} value={draft.digits} onChange={(event) => set("digits", event.target.value)} />
        </FormField>
        <FormField
          id="num-next"
          label={t("numbering.nextNumber")}
          required
          error={errorOf("next_number")}
          description={setting.used ? t("numbering.lastUsed", { year: setting.year ?? "", last: setting.last_number ?? 0 }) : t("numbering.unused", { year: setting.year ?? "" })}
        >
          <Input id="num-next" type="number" dir="ltr" min={1} value={draft.next_number} onChange={(event) => set("next_number", event.target.value)} />
        </FormField>
        <div className="rounded-card border border-border bg-surface-muted p-3">
          <p className="type-caption text-fg-secondary">{setting.wired ? t("numbering.preview") : t("numbering.previewHint")}</p>
          <p className="type-body font-semibold text-fg"><bdi dir="ltr">{preview}</bdi></p>
        </div>
        <p className="type-caption text-fg-secondary">{t("numbering.reserveNote")}</p>
      </div>
    </FormSheet>
  );
}

function HistorySheet({ setting, onClose }: { setting: NumberingSetting; onClose: () => void }) {
  const { t } = useTranslation("restaurant/settings");
  const language = i18n.resolvedLanguage ?? "en";
  const history = useNumberingHistory(setting.doc_type);
  const rows = history.data ?? [];
  const show = (value: unknown) => (value === null || value === undefined || value === "" ? "—" : String(value));

  return (
    <FormSheet open onOpenChange={onClose} title={t("numbering.historyTitle", { type: labelOf(setting, language, t) })} submitLabel={t("numbering.close")} isSubmitting={false} isDirty={false} size="md" onSubmit={async () => onClose()}>
      {history.isPending ? (
        <p className="type-body-sm text-fg-secondary">…</p>
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("numbering.historyEmpty")}</p>
      ) : (
        <ul className="divide-y divide-table-divider">
          {rows.map((row, index) => (
            <li key={index} className="space-y-1 py-3">
              <p className="type-caption text-fg-secondary">
                {typeof row.changed_at === "string" ? formatDateTime(row.changed_at, language) : typeof row.created_at === "string" ? formatDateTime(row.created_at, language) : "—"}
                {typeof row.changed_by_name === "string" ? ` · ${row.changed_by_name}` : ""}
              </p>
              <p className="type-body-sm text-fg">
                <bdi dir="ltr">
                  {show(row.prefix ?? row.new_prefix)} · {show(row.digits ?? row.new_digits)} · {show(row.next_number ?? row.new_next_number)}
                </bdi>
              </p>
            </li>
          ))}
        </ul>
      )}
    </FormSheet>
  );
}

export function DocumentNumberingPage() {
  const { t } = useTranslation("restaurant/settings");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(DOC_NUMBERING.manage);
  const thisYear = new Date().getFullYear();
  const [year, setYear] = useState(thisYear);
  const query = useNumberingSettings(year);
  const rows = query.data ?? [];
  const [editing, setEditing] = useState<NumberingSetting | null>(null);
  const [viewing, setViewing] = useState<NumberingSetting | null>(null);

  return (
    <>
      <ListPageTemplate
        title={t("numbering.title")}
        description={t("numbering.description")}
        filters={
          <div className="w-full sm:max-w-[10rem]">
            <Select
              aria-label={t("numbering.year")}
              dir={i18n.dir()}
              value={String(year)}
              onValueChange={(value) => setYear(Number(value))}
              options={[thisYear + 1, thisYear, thisYear - 1, thisYear - 2].map((value) => ({ value: String(value), label: String(value) }))}
            />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <Hash aria-hidden="true" className="size-6" />, title: t("numbering.empty") }}
      >
        <div className="space-y-3">
          <InfoBanner tone="info" title={t("numbering.centralNotice")} description={t("numbering.centralNoticeHint")} />
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("numbering.type")}</TableHead>
                  <TableHead>{t("numbering.prefix")}</TableHead>
                  <TableHead>{t("numbering.digits")}</TableHead>
                  <TableHead>{t("numbering.lastNumber", { year })}</TableHead>
                  <TableHead>{t("numbering.nextNumber")}</TableHead>
                  <TableHead>{t("numbering.preview")}</TableHead>
                  <TableHead><span className="sr-only">{t("numbering.actions")}</span></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.doc_type}>
                    <TableCell className="font-medium">
                      {labelOf(row, language, t)}
                      <p className="type-caption text-fg-secondary">{t(`numbering.reset.${row.reset_frequency === "never" ? "never" : "yearly"}`)}</p>
                    </TableCell>
                    <TableCell><bdi dir="ltr">{row.prefix || "—"}</bdi></TableCell>
                    <TableCell className="tabular-nums">{row.digits ?? "—"}</TableCell>
                    <TableCell className="tabular-nums">{row.used ? row.last_number : <span className="type-caption text-fg-secondary">{t("numbering.notUsedYet")}</span>}</TableCell>
                    <TableCell className="tabular-nums">{row.next_number ?? "—"}</TableCell>
                    <TableCell>
                      <bdi dir="ltr">{row.next_preview || "—"}</bdi>
                      {!row.wired && <Badge variant="warning" className="ms-2">{t("numbering.appliesLater")}</Badge>}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <IconButton variant="ghost" aria-label={t("numbering.history")} icon={<History />} onClick={() => setViewing(row)} />
                        {canManage && <IconButton variant="ghost" aria-label={t("numbering.edit")} icon={<Pencil />} onClick={() => setEditing(row)} />}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      </ListPageTemplate>
      {editing && <EditSheet setting={editing} year={year} onClose={() => setEditing(null)} />}
      {viewing && <HistorySheet setting={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
