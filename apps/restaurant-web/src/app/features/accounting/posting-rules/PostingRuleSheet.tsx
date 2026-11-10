import {
  useMemo,
  useState,
} from "react";

import {
  Eye,
  Plus,
  Trash2,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  useMappings,
  usePostableAccounts,
} from "../accounting.queries";

import {
  AccountPicker,
  Amount,
} from "../components/accounting-ui";

import {
  humanize,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  usePreviewRule,
  useSaveRule,
} from "./posting-rules.api";

import {
  DEFAULT_AMOUNT_FIELD,
  ORDER_TYPES,
  eventLabel,
  newLine,
  previewLines,
  ruleBody,
  ruleProblems,
  ruleValues,
  sampleAmounts,
  unbalancedFields,
  type ConditionKind,
  type LineValues,
  type RuleValues,
} from "./posting-rules.logic";

import type {
  PostingEvent,
  PostingRule,
  PreviewLine,
  RulePreview,
} from "./posting-rules.types";

/*
 * ==========================================
 * POSTING RULE BUILDER (N7 §3)
 * ==========================================
 *
 * Event, an optional condition (has a tip /
 * order type / amount ≥), composite amounts,
 * then debit and credit lines: a system
 * account (or an account of this book) and a
 * share of a base amount. For each base amount
 * the debit shares must equal the credit
 * shares. "Preview" runs it on sample
 * amounts without saving.
 */
export function PostingRuleSheet({
  rule,
  bookId,
  events,
  onClose,
}: {
  rule: PostingRule | null;
  bookId: string | null;
  events: readonly PostingEvent[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useN7ErrorToast();
  const save = useSaveRule();
  const preview = usePreviewRule();
  const idempotency = useIdempotencyKey();
  const isNew = !rule;
  const [scope, setScope] = useState<"book" | "all">(rule ? (rule.book_branch_id ? "book" : "all") : "book");
  const ruleBook = scope === "book" ? (rule?.book_branch_id ?? bookId) : null;
  const mappings = useMappings(ruleBook ?? bookId);
  const accounts = usePostableAccounts(Boolean(ruleBook), ruleBook);
  const [values, setValues] = useState<RuleValues>(() => ruleValues(rule));
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<RulePreview | null>(null);
  const problems = ruleProblems(values, scope === "all");
  const initial = useMemo(() => JSON.stringify(ruleValues(rule)), [rule]);
  const event = events.find((row) => row.event_key === values.event_key);
  const baseFields = event?.amount_fields?.length ? event.amount_fields : event?.fields?.length ? event.fields : [DEFAULT_AMOUNT_FIELD];
  const amountFields = [...new Set([...baseFields, ...values.composite.map((row) => row.name.trim()).filter(Boolean), ...[...values.debit, ...values.credit].map((line) => line.amount_field)])];
  const unbalanced = unbalancedFields(values.debit, values.credit);
  const set = (patch: Partial<RuleValues>) => {
    setResult(null);
    setValues((current) => ({ ...current, ...patch }));
  };
  const mappingLabel = (key: string, fallback?: string) => t(`mappings.keys.${key}.title`, { defaultValue: fallback || humanize(key) });
  const mappingOptions = (mappings.data?.items ?? []).map((item) => ({ value: item.key, label: mappingLabel(item.key, item.label) }));
  const fieldLabel = (field: string) => (field === DEFAULT_AMOUNT_FIELD ? t("postingRules.mainAmount") : humanize(field));
  const error = (key: keyof typeof problems) => (tried && typeof problems[key] === "string" ? t(problems[key] as string) : undefined);

  const updateLine = (side: "debit" | "credit", index: number, patch: Partial<LineValues>) => set({ [side]: values[side].map((line, at) => (at === index ? { ...line, ...patch } : line)) } as Partial<RuleValues>);
  const removeLine = (side: "debit" | "credit", index: number) => set({ [side]: values[side].filter((_, at) => at !== index) } as Partial<RuleValues>);
  const addLine = (side: "debit" | "credit") => set({ [side]: [...values[side], newLine(scope === "all" ? "mapping" : "mapping")] } as Partial<RuleValues>);

  const lineEditor = (side: "debit" | "credit") => (
    <section className="space-y-3" aria-label={t(`postingRules.${side}`)}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="type-body-sm font-semibold text-fg">{t(`postingRules.${side}`)}</h3>
        <Button size="sm" variant="outline" onClick={() => addLine(side)}><Plus aria-hidden="true" className="size-4" />{t("postingRules.addLine")}</Button>
      </div>
      {values[side].map((line, index) => {
        const lineError = tried ? problems.lineErrors?.[`${side}.${index}`] : undefined;

        return (
          <div key={`${side}-${index}`} className={`space-y-3 rounded-input border p-3 ${lineError ? "border-danger" : "border-border"}`}>
            <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
              <Select
                aria-label={t("postingRules.target")}
                dir={i18n.dir()}
                disabled={scope === "all"}
                value={line.target}
                onValueChange={(next) => updateLine(side, index, { target: next as LineValues["target"] })}
                options={[{ value: "mapping", label: t("postingRules.targets.mapping") }, { value: "account", label: t("postingRules.targets.account") }]}
              />
              {line.target === "mapping" ? (
                <Select aria-label={t("postingRules.targets.mapping")} dir={i18n.dir()} value={line.mapping_key} placeholder={t("postingRules.pickMapping")} onValueChange={(next) => updateLine(side, index, { mapping_key: next })} options={mappingOptions} />
              ) : (
                <AccountPicker accounts={accounts.data ?? []} value={line.account_id} onChange={(next) => updateLine(side, index, { account_id: next })} />
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-[8rem_1fr_auto] sm:items-end">
              <FormField id={`${side}-${index}-w`} label={t("postingRules.weight")} className="gap-1">
                <Input id={`${side}-${index}-w`} inputMode="decimal" dir="ltr" value={line.weight_pct} onChange={(event) => updateLine(side, index, { weight_pct: event.target.value })} />
              </FormField>
              <FormField id={`${side}-${index}-f`} label={t("postingRules.amountField")} className="gap-1">
                <Select aria-label={t("postingRules.amountField")} dir={i18n.dir()} value={line.amount_field} onValueChange={(next) => updateLine(side, index, { amount_field: next })} options={amountFields.map((field) => ({ value: field, label: fieldLabel(field) }))} />
              </FormField>
              <IconButton variant="ghost" aria-label={t("postingRules.removeLine")} icon={<Trash2 />} disabled={values[side].length < 2} onClick={() => removeLine(side, index)} />
            </div>
            <Input aria-label={t("postingRules.lineDescription")} placeholder={t("postingRules.lineDescription")} maxLength={200} value={line.description} onChange={(event) => updateLine(side, index, { description: event.target.value })} />
            {lineError && <p className="type-caption text-danger">{t(lineError)}</p>}
          </div>
        );
      })}
    </section>
  );

  const previewTable = (title: string, lines: PreviewLine[]) => (
    <div className="space-y-1">
      <p className="type-caption font-semibold text-fg-secondary">{title}</p>
      {lines.length ? (
        <ul className="space-y-1">
          {lines.map((line, index) => (
            <li key={index} className="flex items-center justify-between gap-3 type-body-sm">
              <bdi>{line.account_name ? `${line.account_code ? `${line.account_code} · ` : ""}${line.account_name}` : line.mapping_key ? mappingLabel(line.mapping_key) : "—"}</bdi>
              <Amount value={line.amount} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="type-caption text-fg-muted">—</p>
      )}
    </div>
  );

  const conditionKinds: ConditionKind[] = values.condition.kind === "custom" ? ["none", "has_tip", "order_type", "amount_gte", "custom"] : ["none", "has_tip", "order_type", "amount_gte"];
  const result2 = previewLines(result);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={isNew ? t("postingRules.add") : t("postingRules.edit")}
      description={t("postingRules.formHint")}
      submitLabel={isNew ? t("postingRules.create") : t("common.save")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== initial}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: rule?.id, body: ruleBody(values, ruleBook, isNew), key: isNew ? idempotency.key : undefined });
          toast.success(t("postingRules.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
          if (isNew && !shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      {event && !event.wired && <InfoBanner tone="warning" icon={<TriangleAlert aria-hidden="true" className="size-4" />} title={t("postingRules.notWiredTitle")} description={t("postingRules.notWiredHint")} />}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="pr-event" label={t("postingRules.event")} required error={error("event_key")}>
          <Select aria-label={t("postingRules.event")} dir={i18n.dir()} disabled={!isNew} value={values.event_key} isInvalid={Boolean(error("event_key"))} placeholder={t("postingRules.pickEvent")} onValueChange={(next) => set({ event_key: next })} options={events.map((row) => ({ value: row.event_key, label: eventLabel(row, row.event_key, language) }))} />
        </FormField>
        <FormField id="pr-scope" label={t("postingRules.scope")} description={scope === "all" ? t("postingRules.scopeAllHint") : undefined}>
          <Select aria-label={t("postingRules.scope")} dir={i18n.dir()} disabled={!isNew} value={scope} onValueChange={(next) => { setScope(next as "book" | "all"); setResult(null); }} options={[{ value: "book", label: t("postingRules.scopes.book") }, { value: "all", label: t("postingRules.scopes.all") }]} />
        </FormField>
      </div>

      <FormField id="pr-name" label={t("postingRules.name")} required error={error("name")}>
        <Input id="pr-name" maxLength={150} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <FormField id="pr-desc" label={t("postingRules.descriptionField")} error={error("description")}>
        <Textarea id="pr-desc" rows={2} maxLength={500} value={values.description} onChange={(event) => set({ description: event.target.value })} />
      </FormField>

      <section className="space-y-3 rounded-input border border-border p-3" aria-label={t("postingRules.condition")}>
        <FormField id="pr-cond" label={t("postingRules.condition")} description={t("postingRules.conditionHint")} error={error("condition")}>
          <Select aria-label={t("postingRules.condition")} dir={i18n.dir()} value={values.condition.kind} onValueChange={(next) => set({ condition: { ...values.condition, kind: next as ConditionKind } })} options={conditionKinds.map((kind) => ({ value: kind, label: t(`postingRules.conditions.${kind}`) }))} />
        </FormField>
        {values.condition.kind === "has_tip" && (
          <label className="flex items-center justify-between gap-3 type-body-sm text-fg">
            <span>{t("postingRules.hasTip")}</span>
            <Switch checked={values.condition.hasTip} onCheckedChange={(checked) => set({ condition: { ...values.condition, hasTip: checked } })} aria-label={t("postingRules.hasTip")} />
          </label>
        )}
        {values.condition.kind === "order_type" && (
          <div className="flex flex-wrap gap-4">
            {ORDER_TYPES.map((type) => (
              <label key={type} className="flex items-center gap-2 type-body-sm text-fg">
                <Checkbox
                  checked={values.condition.orderTypes.includes(type)}
                  onCheckedChange={(checked) => set({ condition: { ...values.condition, orderTypes: checked === true ? [...values.condition.orderTypes, type] : values.condition.orderTypes.filter((item) => item !== type) } })}
                />
                {t(`postingRules.orderTypes.${type}`)}
              </label>
            ))}
          </div>
        )}
        {values.condition.kind === "amount_gte" && (
          <Input aria-label={t("postingRules.amountAtLeast")} placeholder={t("postingRules.amountAtLeast")} inputMode="decimal" dir="ltr" value={values.condition.amount} onChange={(event) => set({ condition: { ...values.condition, amount: event.target.value } })} />
        )}
        {values.condition.kind === "custom" && <p className="type-caption text-fg-secondary">{t("postingRules.customCondition")}</p>}
      </section>

      <section className="space-y-3 rounded-input border border-border p-3" aria-label={t("postingRules.composite")}>
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="type-body-sm font-semibold text-fg">{t("postingRules.composite")}</h3>
            <p className="type-caption text-fg-secondary">{t("postingRules.compositeHint")}</p>
          </div>
          <Button size="sm" variant="outline" disabled={baseFields.length < 2} onClick={() => set({ composite: [...values.composite, { name: "", fields: [] }] })}><Plus aria-hidden="true" className="size-4" />{t("postingRules.addComposite")}</Button>
        </div>
        {values.composite.map((row, index) => (
          <div key={index} className="space-y-2 rounded-input border border-border p-3">
            <div className="flex items-center gap-2">
              <Input aria-label={t("postingRules.compositeName")} placeholder={t("postingRules.compositeName")} dir="ltr" maxLength={40} value={row.name} onChange={(event) => set({ composite: values.composite.map((item, at) => (at === index ? { ...item, name: event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "") } : item)) })} />
              <IconButton variant="ghost" aria-label={t("postingRules.removeComposite")} icon={<Trash2 />} onClick={() => set({ composite: values.composite.filter((_, at) => at !== index) })} />
            </div>
            <div className="flex flex-wrap gap-4">
              {baseFields.map((field) => (
                <label key={field} className="flex items-center gap-2 type-body-sm text-fg">
                  <Checkbox checked={row.fields.includes(field)} onCheckedChange={(checked) => set({ composite: values.composite.map((item, at) => (at === index ? { ...item, fields: checked === true ? [...item.fields, field] : item.fields.filter((value) => value !== field) } : item)) })} />
                  {fieldLabel(field)}
                </label>
              ))}
            </div>
          </div>
        ))}
        {error("composite") && <p className="type-caption text-danger">{error("composite")}</p>}
      </section>

      {lineEditor("debit")}
      {lineEditor("credit")}
      {error("lines") && <p className="type-caption text-danger">{error("lines")}</p>}
      {unbalanced.length > 0 && (
        <InfoBanner
          tone={tried ? "danger" : "warning"}
          title={t("postingRules.errors.unbalanced")}
          description={unbalanced.map((row) => t("postingRules.unbalancedRow", { field: fieldLabel(row.field), debit: row.debit, credit: row.credit })).join(" · ")}
        />
      )}

      {isNew && (
        <label className="flex items-center justify-between gap-3 type-body-sm font-medium text-fg">
          <span>
            {t("postingRules.activateNow")}
            <span className="block type-caption font-normal text-fg-secondary">{t("postingRules.activateHint")}</span>
          </span>
          <Switch checked={values.activate} onCheckedChange={(checked) => set({ activate: checked })} aria-label={t("postingRules.activateNow")} />
        </label>
      )}

      <section className="space-y-3 rounded-input border border-border p-3" aria-label={t("postingRules.preview")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="type-caption text-fg-secondary">{t("postingRules.previewHint")}</p>
          <Button
            size="sm"
            variant="outline"
            disabled={preview.isPending || !values.event_key || Boolean(problems.lineErrors) || Boolean(problems.lines)}
            onClick={async () => {
              try {
                setResult(await preview.mutateAsync({ ...ruleBody(values, ruleBook, true), amounts: sampleAmounts(values) }));
              } catch (failure) {
                showError(failure);
              }
            }}
          >
            <Eye aria-hidden="true" className="size-4" />
            {t("postingRules.preview")}
          </Button>
        </div>
        {result && (
          <div className="grid gap-3 sm:grid-cols-2">
            {previewTable(t("postingRules.debit"), result2.debit)}
            {previewTable(t("postingRules.credit"), result2.credit)}
            {result.fallback && <p className="type-caption text-fg-secondary sm:col-span-2">{t("postingRules.previewFallback")}</p>}
          </div>
        )}
      </section>
    </FormSheet>
  );
}
