import {
  useState,
} from "react";

import {
  Eye,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  FormField,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  usePreviewSegment,
  useSaveSegment,
  useVipTiers,
  type Segment,
  type SegmentPreview,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  EMPTY_RULES,
  HEALTH,
  rulesCount,
  rulesFromValues,
  rulesProblems,
  segmentPatch,
  segmentProblems,
  toggleId,
  valuesFromRules,
  type Health,
  type RuleValues,
} from "./crm-logic";

import {
  PhoneText,
} from "./crm-ui";

/*
 * ==========================================
 * SEGMENT — rules, preview, save (C2 §11)
 * ==========================================
 *
 * Every filled rule applies together (AND). The
 * owner sees how many customers match before
 * saving.
 */
export function SegmentSheet({
  segment,
  canViewVip,
  onClose,
}: {
  segment: Segment | null;
  canViewVip: boolean;
  onClose: (saved?: Segment) => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const { branches } = useBranchContext();
  const tiers = useVipTiers(canViewVip);
  const save = useSaveSegment();
  const preview = usePreviewSegment();
  const [name, setName] = useState(segment?.name ?? "");
  const [description, setDescription] = useState(segment?.description ?? "");
  const [active, setActive] = useState(segment?.is_active ?? true);
  const [rules, setRules] = useState<RuleValues>(segment ? valuesFromRules(segment.rules) : EMPTY_RULES);
  const [tried, setTried] = useState(false);
  const [result, setResult] = useState<{ key: string; data: SegmentPreview } | null>(null);
  const problems = { ...segmentProblems({ name, description }), ...rulesProblems(rules) };
  const built = rulesFromValues(rules);
  const builtKey = JSON.stringify(built);
  const patch = segment ? segmentPatch({ name, description, rules: built, is_active: active }, segment) : null;
  const dirty = segment ? Object.keys(patch ?? {}).length > 0 : Boolean(name || rulesCount(built));
  const shown = (key: string) => (tried && (problems as Record<string, string | undefined>)[key] ? t((problems as Record<string, string>)[key]) : undefined);
  const set = <K extends keyof RuleValues>(key: K, value: RuleValues[K]) => setRules((current) => ({ ...current, [key]: value }));
  const fresh = result && result.key === builtKey ? result.data : null;
  const number = (key: "min_spend" | "max_spend" | "min_visits" | "max_visits" | "last_order_older_than_days" | "last_order_within_days", decimal = false) => (
    <FormField id={`crm-rule-${key}`} label={t(`segments.rules.${key}`)} error={shown(key)}>
      <Input id={`crm-rule-${key}`} inputMode={decimal ? "decimal" : "numeric"} dir="ltr" value={rules[key]} onChange={(event) => set(key, event.target.value)} />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={() => onClose()}
      title={t(segment ? "segments.editTitle" : "segments.newTitle")}
      description={t("segments.sheetHint")}
      submitLabel={t(segment ? "common.save" : "segments.create")}
      submitDisabled={Boolean(segment) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="lg"
      onSubmit={async () => {
        setTried(true);

        if (Object.values(problems).some(Boolean)) return;

        try {
          const saved = await save.mutateAsync(
            segment ? { id: segment.id, body: patch ?? {} } : { body: { name: name.trim(), ...(description.trim() ? { description: description.trim() } : {}), rules: built } },
          );

          toast.success(t(segment ? "segments.saved" : "segments.created"));
          onClose(saved);
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-segment-name" label={t("segments.name")} required error={shown("name")}>
        <Input id="crm-segment-name" maxLength={100} value={name} onChange={(event) => setName(event.target.value)} />
      </FormField>
      <FormField id="crm-segment-description" label={t("segments.descriptionLabel")} error={shown("description")}>
        <Textarea id="crm-segment-description" rows={2} maxLength={300} value={description} onChange={(event) => setDescription(event.target.value)} />
      </FormField>
      {segment && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>{t("segments.active")}</span>
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}

      <section className="space-y-4 rounded-card border border-border p-3 sm:p-4">
        <div>
          <h3 className="type-label text-fg">{t("segments.rulesTitle")}</h3>
          <p className="type-caption text-fg-secondary">{t("segments.rulesHint")}</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {number("min_spend", true)}
          {number("max_spend", true)}
          {number("min_visits")}
          {number("max_visits")}
          {number("last_order_within_days")}
          {number("last_order_older_than_days")}
        </div>
        <FormField id="crm-rule-branch" label={t("segments.rules.branch_id")} description={t("segments.rules.branchHint")}>
          <Select
            aria-label={t("segments.rules.branch_id")}
            dir={i18n.dir()}
            value={rules.branch_id || "any"}
            onValueChange={(value) => set("branch_id", value === "any" ? "" : value)}
            options={[{ value: "any", label: t("segments.rules.anyBranch") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]}
          />
        </FormField>
        <FormField id="crm-rule-health" label={t("segments.rules.health")} error={shown("health")}>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {HEALTH.map((code) => (
              <label key={code} className="flex items-center gap-2 type-body-sm text-fg">
                <Checkbox checked={rules.health.includes(code)} onCheckedChange={() => set("health", toggleId(rules.health, code) as Health[])} />
                {t(`health.${code}`)}
              </label>
            ))}
          </div>
        </FormField>
        {canViewVip && (tiers.data ?? []).length > 0 && (
          <FormField id="crm-rule-vip" label={t("segments.rules.vip_tier_ids")} error={shown("vip_tier_ids")}>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {(tiers.data ?? []).map((tier) => (
                <label key={tier.id} className="flex items-center gap-2 type-body-sm text-fg">
                  <Checkbox checked={rules.vip_tier_ids.includes(tier.id)} onCheckedChange={() => set("vip_tier_ids", toggleId(rules.vip_tier_ids, tier.id))} />
                  <bdi>{tier.name}</bdi>
                </label>
              ))}
            </div>
          </FormField>
        )}
        <FormField id="crm-rule-allergy" label={t("segments.rules.has_allergy")}>
          <SegmentedControl
            aria-label={t("segments.rules.has_allergy")}
            dir={i18n.dir()}
            size="sm"
            value={rules.has_allergy}
            onValueChange={(value) => set("has_allergy", value as RuleValues["has_allergy"])}
            options={[{ value: "any", label: t("segments.rules.allergyAny") }, { value: "yes", label: t("segments.rules.allergyYes") }, { value: "no", label: t("segments.rules.allergyNo") }]}
          />
        </FormField>
      </section>

      <section className="space-y-3 rounded-card border border-border bg-surface-muted p-3 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="type-label text-fg">{t("segments.preview")}</h3>
            <p className="type-caption text-fg-secondary">{fresh ? t("segments.matches", { count: fresh.count }) : t("segments.previewHint")}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={preview.isPending || Object.keys(rulesProblems(rules)).length > 0}
            onClick={() => {
              void preview
                .mutateAsync(built)
                .then((data) => setResult({ key: builtKey, data }))
                .catch(showError);
            }}
          >
            <Eye aria-hidden="true" className="size-4" />
            {preview.isPending ? t("segments.counting") : t("segments.count")}
          </Button>
        </div>
        {fresh && fresh.sample.length > 0 && (
          <ul className="divide-y divide-border rounded-control border border-border bg-surface">
            {fresh.sample.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 px-3 py-2 type-body-sm">
                <bdi className="text-fg">{row.anonymized_at ? t("customers.anonymizedName") : row.name}</bdi>
                <PhoneText phone={row.phone} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </FormSheet>
  );
}
