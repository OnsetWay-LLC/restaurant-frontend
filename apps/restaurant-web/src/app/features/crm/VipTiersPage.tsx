import {
  useState,
} from "react";

import {
  Crown,
  Plus,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  RowActionsMenu,
  SegmentedControl,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  codeFromName,
} from "../../lib/random-code";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  CRM,
  useDeletePolicy,
  useSavePolicy,
  useSaveTier,
  useVipTiers,
  type VipTier,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  EMPTY_TIER,
  ladderProblem,
  policyBody,
  policyProblems,
  tierBody,
  tierProblems,
  type PolicyValues,
  type TierValues,
} from "./crm-logic";

const str = (value: string | number | null | undefined) => (value === null || value === undefined ? "" : String(Number(value)));

function TierSheet({
  tier,
  tiers,
  onClose,
}: {
  tier: VipTier | null;
  tiers: VipTier[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const save = useSaveTier();
  const nextPriority = Math.max(0, ...tiers.filter((row) => row.is_active).map((row) => row.priority)) + 1;
  const before: TierValues | null = tier
    ? {
        name: tier.name,
        min_spend_threshold: str(tier.min_spend_threshold),
        min_visit_count: String(tier.min_visit_count),
        evaluation_window_days: String(tier.evaluation_window_days),
        demotion_grace_days: String(tier.demotion_grace_days),
        priority: String(tier.priority),
      }
    : null;
  const [values, setValues] = useState<TierValues>(before ?? { ...EMPTY_TIER, priority: String(nextPriority) });
  const [active, setActive] = useState(tier?.is_active ?? true);
  const [tried, setTried] = useState(false);
  const problems = tierProblems(values);
  const body = tierBody(values);
  const ladder = Object.keys(problems).length || !active ? null : ladderProblem(tiers, { id: tier?.id, priority: body.priority, min_spend_threshold: body.min_spend_threshold, min_visit_count: body.min_visit_count });
  const dirty = before ? JSON.stringify(values) !== JSON.stringify(before) || active !== tier?.is_active : Boolean(values.name);
  const shown = (key: keyof TierValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const field = (key: Exclude<keyof TierValues, "name">, decimal = false) => (
    <FormField id={`crm-tier-${key}`} label={t(`vipTiers.fields.${key}`)} description={t(`vipTiers.hints.${key}`)} required error={shown(key)}>
      <Input id={`crm-tier-${key}`} inputMode={decimal ? "decimal" : "numeric"} dir="ltr" value={values[key]} onChange={(event) => setValues({ ...values, [key]: event.target.value })} />
    </FormField>
  );

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(tier ? "vipTiers.editTitle" : "vipTiers.newTitle")}
      description={t("vipTiers.sheetHint")}
      submitLabel={t(tier ? "common.save" : "vipTiers.create")}
      submitDisabled={Boolean(tier) && !dirty}
      isSubmitting={save.isPending}
      isDirty={dirty}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length || ladder) return;

        try {
          if (tier) {
            await save.mutateAsync({ tierId: tier.id, body: { ...body, is_active: active } });
          } else {
            /*
             * The code is hidden: made from the name,
             * with a random tail if it's taken.
             */
            for (let attempt = 0; ; attempt += 1) {
              try {
                await save.mutateAsync({ body: { tier_code: codeFromName(values.name, { prefix: "VIP", attempt }), ...body } });
                break;
              } catch (error) {
                if (attempt < 3 && toApiError(error).code === "CRM_VIP_TIER_CODE_EXISTS") continue;

                throw error;
              }
            }
          }

          toast.success(t(tier ? "vipTiers.saved" : "vipTiers.created"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-tier-name" label={t("vipTiers.fields.name")} required error={shown("name")}>
        <Input id="crm-tier-name" maxLength={100} value={values.name} onChange={(event) => setValues({ ...values, name: event.target.value })} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        {field("min_spend_threshold", true)}
        {field("min_visit_count")}
        {field("evaluation_window_days")}
        {field("demotion_grace_days")}
      </div>
      {field("priority")}
      {tried && ladder && <InfoBanner tone="danger" title={t(`vipTiers.ladder.${ladder}`)} />}
      {tier && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("vipTiers.active")}
            <span className="block type-caption text-fg-secondary">{t("vipTiers.activeHint")}</span>
          </span>
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}
    </FormSheet>
  );
}

function PolicySheet({
  tier,
  onClose,
}: {
  tier: VipTier;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const save = useSavePolicy();
  const policy = tier.discount_policy;
  const [values, setValues] = useState<PolicyValues>({
    discount_type: policy?.discount_type ?? "percentage",
    discount_value: str(policy?.discount_value),
    max_discount_amount: str(policy?.max_discount_amount),
    scope: policy?.scope ?? "whole_order",
    stackable: policy?.stackable ?? false,
  });
  const [tried, setTried] = useState(false);
  const problems = policyProblems(values);
  const shown = (key: keyof PolicyValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("vipTiers.policyTitle", { name: tier.name })}
      description={t("vipTiers.policyHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.discount_value)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ tierId: tier.id, body: policyBody(values) });
          toast.success(t("vipTiers.policySaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-policy-type" label={t("vipTiers.policy.type")}>
        <SegmentedControl
          aria-label={t("vipTiers.policy.type")}
          dir={i18n.dir()}
          value={values.discount_type}
          onValueChange={(value) => setValues({ ...values, discount_type: value as PolicyValues["discount_type"] })}
          options={[{ value: "percentage", label: t("vipTiers.policy.percentage") }, { value: "amount", label: t("vipTiers.policy.amount") }]}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="crm-policy-value" label={t(values.discount_type === "percentage" ? "vipTiers.policy.percent" : "vipTiers.policy.value")} required error={shown("discount_value")}>
          <Input id="crm-policy-value" inputMode="decimal" dir="ltr" value={values.discount_value} onChange={(event) => setValues({ ...values, discount_value: event.target.value })} />
        </FormField>
        <FormField id="crm-policy-max" label={t("vipTiers.policy.max")} description={t("vipTiers.policy.maxHint")} error={shown("max_discount_amount")}>
          <Input id="crm-policy-max" inputMode="decimal" dir="ltr" value={values.max_discount_amount} onChange={(event) => setValues({ ...values, max_discount_amount: event.target.value })} />
        </FormField>
      </div>
      <FormField id="crm-policy-scope" label={t("vipTiers.policy.scope")} description={t("vipTiers.policy.scopeHint")}>
        <SegmentedControl
          aria-label={t("vipTiers.policy.scope")}
          dir={i18n.dir()}
          value={values.scope}
          onValueChange={(value) => setValues({ ...values, scope: value as PolicyValues["scope"] })}
          options={[{ value: "whole_order", label: t("vipTiers.policy.wholeOrder") }, { value: "matched_categories", label: t("vipTiers.policy.categories") }]}
        />
      </FormField>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("vipTiers.policy.stackable")}
          <span className="block type-caption text-fg-secondary">{t("vipTiers.policy.stackableHint")}</span>
        </span>
        <Switch checked={values.stackable} onCheckedChange={(stackable) => setValues({ ...values, stackable })} />
      </label>
    </FormSheet>
  );
}

/*
 * ==========================================
 * VIP TIERS — /crm/vip-tiers (C2 §9)
 * ==========================================
 *
 * The ladder: a higher priority is harder to
 * reach. Customers move up on payment and down
 * after the grace days. Each tier may give an
 * automatic POS discount.
 */
export function VipTiersPage() {
  const { t } = useTranslation("restaurant/crm");
  const { format } = useMoney();
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useCrmErrorToast();
  const canConfigure = useCan(CRM.vipConfigure);
  const query = useVipTiers();
  const removePolicy = useDeletePolicy();
  const [sheet, setSheet] = useState<{ kind: "tier" | "policy" | "removePolicy"; tier: VipTier | null } | null>(null);
  const tiers = query.data ?? [];
  const rows = [...tiers].sort((a, b) => Number(b.is_active) - Number(a.is_active) || b.priority - a.priority);
  const policyText = (tier: VipTier) => {
    const policy = tier.discount_policy;

    if (!policy) return t("vipTiers.noDiscount");

    const value = policy.discount_type === "percentage" ? t("vipTiers.percentValue", { value: Number(policy.discount_value).toLocaleString(language) }) : format(policy.discount_value);
    const cap = policy.max_discount_amount !== null && policy.max_discount_amount !== undefined ? t("vipTiers.capValue", { amount: format(policy.max_discount_amount) }) : "";

    return [value, cap].filter(Boolean).join(" · ");
  };

  return (
    <>
      <ListPageTemplate
        title={t("vipTiers.title")}
        description={t("vipTiers.description")}
        total={query.data ? tiers.length : undefined}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setSheet({ kind: "tier", tier: null })}>
              <Plus aria-hidden="true" className="size-4" />
              {t("vipTiers.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Crown aria-hidden="true" className="size-6" />, title: t("vipTiers.empty"), description: t("vipTiers.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("vipTiers.fields.name")}</TableHead>
                <TableHead className="text-end">{t("vipTiers.fields.priority")}</TableHead>
                <TableHead className="text-end">{t("vipTiers.fields.min_spend_threshold")}</TableHead>
                <TableHead className="text-end">{t("vipTiers.fields.min_visit_count")}</TableHead>
                <TableHead>{t("vipTiers.window")}</TableHead>
                <TableHead>{t("vipTiers.discount")}</TableHead>
                <TableHead>{t("vipTiers.status")}</TableHead>
                {canConfigure && <TableHead><span className="sr-only">{t("vipTiers.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((tier) => (
                <TableRow key={tier.id}>
                  <TableCell className="font-semibold text-fg"><bdi>{tier.name}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums">{tier.priority.toLocaleString(language)}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(tier.min_spend_threshold)}</TableCell>
                  <TableCell className="text-end tabular-nums">{tier.min_visit_count.toLocaleString(language)}</TableCell>
                  <TableCell>{t("vipTiers.windowValue", { days: tier.evaluation_window_days.toLocaleString(language), grace: tier.demotion_grace_days.toLocaleString(language) })}</TableCell>
                  <TableCell>
                    {policyText(tier)}
                    {tier.discount_policy?.stackable && <Badge variant="info" className="ms-2">{t("vipTiers.stacks")}</Badge>}
                  </TableCell>
                  <TableCell><Badge variant={tier.is_active ? "success" : "neutral"}>{t(tier.is_active ? "vipTiers.isActive" : "vipTiers.archived")}</Badge></TableCell>
                  {canConfigure && (
                    <TableCell className="text-end">
                      <RowActionsMenu
                        label={t("vipTiers.actionsFor", { name: tier.name })}
                        dir={i18n.dir()}
                        items={[
                          { id: "edit", label: t("common.edit"), onSelect: () => setSheet({ kind: "tier", tier }) },
                          { id: "policy", label: t(tier.discount_policy ? "vipTiers.editDiscount" : "vipTiers.setDiscount"), onSelect: () => setSheet({ kind: "policy", tier }) },
                          ...(tier.discount_policy ? [{ id: "remove", label: t("vipTiers.removeDiscount"), destructive: true, separatorBefore: true, onSelect: () => setSheet({ kind: "removePolicy" as const, tier }) }] : []),
                        ]}
                      />
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {sheet?.kind === "tier" && <TierSheet tier={sheet.tier} tiers={tiers} onClose={() => setSheet(null)} />}
      {sheet?.kind === "policy" && sheet.tier && <PolicySheet tier={sheet.tier} onClose={() => setSheet(null)} />}
      {sheet?.kind === "removePolicy" && sheet.tier && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("vipTiers.removeDiscountTitle", { name: sheet.tier.name })}
          description={t("vipTiers.removeDiscountHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("vipTiers.removeDiscount")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await removePolicy.mutateAsync(sheet.tier?.id ?? "");
            toast.success(t("vipTiers.discountRemoved"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
