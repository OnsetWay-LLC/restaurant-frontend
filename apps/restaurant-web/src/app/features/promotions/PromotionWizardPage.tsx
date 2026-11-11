import {
  useState,
} from "react";

import {
  ArrowLeft,
  ArrowRight,
  Check,
  Plus,
  Trash2,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SegmentedControl,
  Select,
  Skeleton,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  ForbiddenContent,
} from "../ForbiddenContent";

import {
  menuSend,
} from "../menu/menu-common";

import {
  Section,
  ScheduleEditor,
} from "../menu/menu-ui";

import {
  useSegments,
} from "../crm/crm-common";

import {
  CustomerPicker,
} from "../crm/crm-ui";

import {
  useLoyaltyTiers,
} from "../loyalty/loyalty-common";

import {
  PRM,
  addRule,
  putPart,
  useDefinition,
  useInvalidatePromotions,
  usePromotion,
  type Promotion,
} from "./promotions-common";

import {
  prmErrorCode,
  usePrmErrorToast,
} from "./promotions-errors";

import {
  useMenuNames,
} from "./promotions-hooks";

import {
  CHANNELS,
  CUSTOMER_SCOPE_TYPES,
  DEFAULT_BENEFIT,
  EXCLUSIVITY,
  LIMIT_TYPES,
  MONEY_LIMITS,
  PROMO_TYPES,
  STACK_BASIS,
  WIZARD_STEPS,
  benefitBody,
  tierOptions,
  conditionRoot,
  createBody,
  customerScopeBody,
  emptyWizard,
  isEditableStatus,
  limitsBody,
  newBenefit,
  newSlot,
  newTier,
  patchBody,
  promoCode,
  rowKey,
  scheduleBody,
  scopeBody,
  slotsBody,
  stackingBody,
  stepProblems,
  tiersBody,
  usesBundlePrice,
  usesSlots,
  usesTiers,
  wizardFromDefinition,
  type CustomerScopeType,
  type LimitType,
  type PromoType,
  type WizardStep,
  type WizardValues,
} from "./promotions.logic";

import {
  BenefitsEditor,
  ConditionsEditor,
  SlotsEditor,
  TiersEditor,
} from "./PromotionRuleEditors";

import {
  BranchesPicker,
  CategoriesPicker,
  ChoicePills,
  ItemsPicker,
  TierPills,
} from "./promotions-ui";

/*
 * ==========================================
 * PROMOTION WIZARD — /promotions/new and
 * /promotions/:id/edit (PRM §2)
 * ==========================================
 *
 * One page, seven steps: basics → rule → when →
 * where & who → limits → stacking → review.
 * Save = create (or PATCH) then each part's PUT
 * in order; a failure keeps what was saved and
 * the next Save carries on from there. Drafts
 * only (an active promotion gets a new version).
 * The promotion code is made from the name and
 * never shown.
 */
interface Saved {
  id: string | null;
  ruleId: string | null;
}

function Wizard({
  initial,
  promotion,
  ruleId,
  notice,
}: {
  initial: WizardValues;
  promotion: Promotion | null;
  ruleId: string | null;
  notice?: string;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const navigate = useNavigate();
  const showError = usePrmErrorToast();
  const invalidate = useInvalidatePromotions();
  const canStacking = useHeadOfficeCan(PRM.stacking);
  const [start] = useState<WizardValues>(initial);
  const [values, setValues] = useState<WizardValues>(initial);
  const [step, setStep] = useState<WizardStep>("basics");
  const [tried, setTried] = useState<Partial<Record<WizardStep, boolean>>>({});
  const [saved, setSaved] = useState<Saved>({ id: promotion?.id ?? null, ruleId });
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);
  const dirty = !done && JSON.stringify(values) !== JSON.stringify(start);
  const index = WIZARD_STEPS.indexOf(step);
  const problems = stepProblems(step, values);
  const shown = (key: string) => (tried[step] && problems[key] ? t(problems[key] ?? "") : undefined);
  const set = <K extends keyof WizardValues>(key: K, value: WizardValues[K]) => setValues((current) => ({ ...current, [key]: value }));
  const go = (next: WizardStep) => {
    setStep(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const next = () => {
    setTried((current) => ({ ...current, [step]: true }));

    if (Object.keys(problems).length) return;

    const after = WIZARD_STEPS[index + 1];

    if (after) go(after);
  };

  const save = async () => {
    for (const each of WIZARD_STEPS) {
      if (Object.keys(stepProblems(each, values)).length) {
        setTried((current) => ({ ...current, [each]: true }));
        go(each);
        return;
      }
    }

    setSaving(true);

    let id = saved.id;
    let currentRule = saved.ruleId;

    try {
      if (!id) {
        for (let attempt = 0; ; attempt += 1) {
          try {
            const created = await createPromotion(createBody(values, promoCode(values.name_en, values.name_ar, attempt)));

            id = created.id;
            break;
          } catch (error) {
            if (prmErrorCode(error) !== "PRM_CODE_DUPLICATE" || attempt >= 3) throw error;
          }
        }

        setSaved((current) => ({ ...current, id }));
      } else {
        await patchPromotion(id, patchBody(values));
      }

      const promoId = id as string;

      if (!currentRule) {
        const rule = await addRule(promoId, { rule_priority: 1, ...(values.rule_label.trim() ? { label: values.rule_label.trim() } : {}) });

        currentRule = rule.id;
        setSaved({ id: promoId, ruleId: currentRule });
      }

      await putPart(promoId, `rules/${currentRule}/conditions`, { root: conditionRoot(values) });

      if (values.benefits.length) await putPart(promoId, `rules/${currentRule}/benefits`, { benefits: values.benefits.map(benefitBody) });

      await putPart(promoId, "schedule", scheduleBody(values));
      await putPart(promoId, "scope", scopeBody(values));
      await putPart(promoId, "customer-scope", customerScopeBody(values));
      await putPart(promoId, "limits", limitsBody(values));

      if (usesTiers(values.promo_type)) await putPart(promoId, "tiers", tiersBody(values));
      if (usesSlots(values.promo_type)) await putPart(promoId, "slots", slotsBody(values));
      if (canStacking && promotion) await putPart(promoId, "stacking", stackingBody(values));

      await invalidate();
      setDone(true);
      toast.success(t(promotion ? "wizard.saved" : "wizard.created"));
      navigate(`/promotions/${promoId}`);
    } catch (error) {
      await invalidate();
      showError(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-5">
      <LeavePageGuard when={dirty && !saving} />
      <PageHeader
        title={promotion ? t("wizard.editTitle") : t("wizard.newTitle")}
        description={t("wizard.description")}
        actions={
          <Button variant="outline" onClick={() => navigate(saved.id ? `/promotions/${saved.id}` : "/promotions")}>
            {t("common.cancel")}
          </Button>
        }
      />
      {notice && <InfoBanner tone="warning" title={notice} />}
      {saved.id && !promotion && <InfoBanner tone="info" title={t("wizard.partlySaved")} />}

      <nav aria-label={t("wizard.steps")} className="overflow-x-auto">
        <ol className="flex min-w-max gap-2">
          {WIZARD_STEPS.map((each, at) => (
            <li key={each}>
              <button
                type="button"
                aria-current={each === step ? "step" : undefined}
                onClick={() => (at < index || !Object.keys(problems).length ? go(each) : next())}
                className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3 type-label transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
                  each === step ? "border-brand-primary bg-brand-soft text-brand-primary" : at < index ? "border-border bg-surface text-fg" : "border-border bg-surface text-fg-secondary"
                }`}
              >
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-surface-muted type-caption tabular-nums">{at < index ? <Check aria-hidden="true" className="size-3.5" /> : at + 1}</span>
                {t(`wizard.step.${each}`)}
              </button>
            </li>
          ))}
        </ol>
      </nav>

      {step === "basics" && <BasicsStep values={values} set={set} shown={shown} locked={Boolean(saved.id)} />}
      {step === "rule" && (
        <>
          <Section title={t("rule.conditionsTitle")} description={t("rule.conditionsHint")}>
            <FormField id="prm-rule-label" label={t("rule.label")} error={shown("rule_label")}>
              <Input id="prm-rule-label" maxLength={150} value={values.rule_label} onChange={(event) => set("rule_label", event.target.value)} />
            </FormField>
            <ConditionsEditor
              combinator={values.combinator}
              conditions={values.conditions}
              problems={problems}
              tried={Boolean(tried.rule)}
              onChange={(change) => setValues((current) => ({ ...current, ...change }))}
            />
          </Section>
          {usesTiers(values.promo_type) && (
            <Section title={t("tiers.title")} description={t("tiers.hint")}>
              <TiersEditor tiers={values.tiers} problems={problems} tried={Boolean(tried.rule)} onChange={(tiers) => set("tiers", tiers)} />
            </Section>
          )}
          {usesSlots(values.promo_type) && (
            <Section title={t("slots.title")} description={t("slots.hint")}>
              <SlotsEditor slots={values.slots} problems={problems} tried={Boolean(tried.rule)} onChange={(slots) => set("slots", slots)} />
            </Section>
          )}
          <Section title={t("benefit.title")} description={t("benefit.hint")}>
            <BenefitsEditor benefits={values.benefits} problems={problems} tried={Boolean(tried.rule)} onChange={(benefits) => set("benefits", benefits)} />
            {tried.rule && problems.benefits && (
              <p role="alert" className="type-caption text-danger">
                {t(problems.benefits)}
              </p>
            )}
          </Section>
        </>
      )}
      {step === "schedule" && <ScheduleStep values={values} set={set} shown={shown} />}
      {step === "where" && <WhereStep values={values} set={set} shown={shown} problems={problems} tried={Boolean(tried.where)} />}
      {step === "limits" && <LimitsStep values={values} set={set} shown={shown} problems={problems} tried={Boolean(tried.limits)} />}
      {step === "stacking" && <StackingStep values={values} set={set} shown={shown} readOnly={Boolean(promotion) && !canStacking} />}
      {step === "review" && <ReviewStep values={values} />}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
        <Button variant="outline" disabled={index === 0 || saving} onClick={() => go(WIZARD_STEPS[index - 1] ?? "basics")}>
          {i18n.dir() === "rtl" ? <ArrowRight aria-hidden="true" className="size-4" /> : <ArrowLeft aria-hidden="true" className="size-4" />}
          {t("wizard.back")}
        </Button>
        {step === "review" ? (
          <Button isLoading={saving} disabled={saving} onClick={() => void save()}>
            {saving ? t("common.saving") : t("wizard.saveDraft")}
          </Button>
        ) : (
          <Button onClick={next}>
            {t("wizard.next")}
            {i18n.dir() === "rtl" ? <ArrowLeft aria-hidden="true" className="size-4" /> : <ArrowRight aria-hidden="true" className="size-4" />}
          </Button>
        )}
      </div>
    </section>
  );
}

// direct calls (the wizard runs them in order)
const createPromotion = (body: Record<string, unknown>) => menuSend<Promotion>("post", "/promotions", body);
const patchPromotion = (id: string, body: Record<string, unknown>) => menuSend<Promotion>("patch", `/promotions/${id}`, body);

type Setter = <K extends keyof WizardValues>(key: K, value: WizardValues[K]) => void;

function BasicsStep({
  values,
  set,
  shown,
  locked,
}: {
  values: WizardValues;
  set: Setter;
  shown: (key: string) => string | undefined;
  locked: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");

  return (
    <>
      <Section title={t("basics.title")} description={t("basics.hint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="prm-name-ar" label={t("basics.nameAr")} required error={shown("name_ar")}>
            <Input id="prm-name-ar" dir="rtl" maxLength={150} value={values.name_ar} onChange={(event) => set("name_ar", event.target.value)} />
          </FormField>
          <FormField id="prm-name-en" label={t("basics.nameEn")} error={shown("name_en")}>
            <Input id="prm-name-en" dir="ltr" maxLength={150} value={values.name_en} onChange={(event) => set("name_en", event.target.value)} />
          </FormField>
        </div>
        <FormField id="prm-description" label={t("basics.descriptionLabel")} error={shown("description")}>
          <Textarea id="prm-description" rows={3} maxLength={2000} value={values.description} onChange={(event) => set("description", event.target.value)} />
        </FormField>
      </Section>

      <Section title={t("basics.typeTitle")} description={locked ? t("basics.typeLocked") : t("basics.typeHint")}>
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" role="radiogroup" aria-label={t("basics.typeTitle")}>
          {PROMO_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              role="radio"
              aria-checked={values.promo_type === type}
              disabled={locked && values.promo_type !== type}
              onClick={() => {
                if (locked || values.promo_type === type) return;

                set("promo_type", type);
                set("benefits", [newBenefit(DEFAULT_BENEFIT[type as PromoType])]);
                set("tiers", usesTiers(type) ? [newTier()] : []);
                set("slots", usesSlots(type) ? [newSlot()] : []);
                if (type === "coupon") set("requires_coupon", true);
              }}
              className={`rounded-card border-2 p-3 text-start transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 ${
                values.promo_type === type ? "border-brand-primary bg-brand-soft" : "border-border bg-surface hover:bg-surface-muted"
              }`}
            >
              <span className="block type-label text-fg">{t(`types.${type}`)}</span>
              <span className="block type-caption text-fg-secondary">{t(`typeHints.${type}`)}</span>
            </button>
          ))}
        </div>
      </Section>

      <Section title={t("basics.applyTitle")}>
        <FormField id="prm-apply-on" label={t("basics.applyOn")}>
          <SegmentedControl
            aria-label={t("basics.applyOn")}
            dir={i18n.dir()}
            size="sm"
            value={values.apply_on}
            onValueChange={(value) => set("apply_on", value as WizardValues["apply_on"])}
            options={[
              { value: "order", label: t("basics.onOrder") },
              { value: "item", label: t("basics.onItem") },
            ]}
          />
        </FormField>
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          <span>
            {t("basics.requiresCoupon")}
            <span className="block type-caption text-fg-secondary">{t("basics.requiresCouponHint")}</span>
          </span>
          <Switch checked={values.requires_coupon} onCheckedChange={(value) => set("requires_coupon", value)} />
        </label>
        <div className="grid gap-4 lg:grid-cols-2">
          <FormField id="prm-items" label={t("basics.eligibleItems")} description={t("basics.eligibleHint")} error={shown("item_ids")}>
            <ItemsPicker id="prm-items" label={t("basics.eligibleItems")} value={values.item_ids} onChange={(ids) => set("item_ids", ids)} />
          </FormField>
          <FormField id="prm-categories" label={t("basics.eligibleCategories")} error={shown("category_ids")}>
            <CategoriesPicker id="prm-categories" label={t("basics.eligibleCategories")} value={values.category_ids} onChange={(ids) => set("category_ids", ids)} />
          </FormField>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {usesBundlePrice(values.promo_type) && (
            <FormField id="prm-bundle-price" label={t("basics.bundlePrice")} error={shown("bundle_price")}>
              <Input id="prm-bundle-price" inputMode="decimal" dir="ltr" value={values.bundle_price} onChange={(event) => set("bundle_price", event.target.value)} />
            </FormField>
          )}
          <FormField id="prm-max-apps" label={t("basics.maxApplications")} description={t("basics.maxApplicationsHint")} error={shown("max_applications")}>
            <Input id="prm-max-apps" inputMode="numeric" dir="ltr" value={values.max_applications} onChange={(event) => set("max_applications", event.target.value)} />
          </FormField>
          <FormField id="prm-hint" label={t("basics.hintThreshold")} description={t("basics.hintThresholdHint")} error={shown("hint_threshold")}>
            <Input id="prm-hint" inputMode="decimal" dir="ltr" value={values.hint_threshold} onChange={(event) => set("hint_threshold", event.target.value)} />
          </FormField>
        </div>
      </Section>
    </>
  );
}

function ScheduleStep({
  values,
  set,
  shown,
}: {
  values: WizardValues;
  set: Setter;
  shown: (key: string) => string | undefined;
}) {
  const { t } = useTranslation("restaurant/promotions");

  return (
    <>
      <Section title={t("schedule.title")} description={t("schedule.hint")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField id="prm-from" label={t("schedule.validFrom")} description={t("schedule.emptyNow")} error={shown("valid_from")}>
            <Input id="prm-from" type="datetime-local" dir="ltr" value={values.valid_from} onChange={(event) => set("valid_from", event.target.value)} />
          </FormField>
          <FormField id="prm-to" label={t("schedule.validTo")} description={t("schedule.emptyOpen")} error={shown("valid_to")}>
            <Input id="prm-to" type="datetime-local" dir="ltr" value={values.valid_to} onChange={(event) => set("valid_to", event.target.value)} />
          </FormField>
        </div>
      </Section>
      <Section title={t("schedule.windows")} description={t("schedule.windowsHint")}>
        <ScheduleEditor rows={values.windows} emptyText={t("schedule.allDay")} onChange={(rows) => set("windows", rows)} />
        {shown("windows") && (
          <p role="alert" className="type-caption text-danger">
            {shown("windows")}
          </p>
        )}
      </Section>
      <Section title={t("schedule.excluded")} description={t("schedule.excludedHint")}>
        {values.excluded_dates.map((row) => (
          <div key={row.key} className="flex flex-wrap items-end gap-3">
            <FormField id={`${row.key}-date`} label={t("schedule.date")}>
              <Input id={`${row.key}-date`} type="date" dir="ltr" value={row.date} onChange={(event) => set("excluded_dates", values.excluded_dates.map((other) => (other.key === row.key ? { ...other, date: event.target.value } : other)))} />
            </FormField>
            <FormField id={`${row.key}-reason`} label={t("schedule.reason")} className="min-w-0 flex-1">
              <Input id={`${row.key}-reason`} maxLength={200} value={row.reason} onChange={(event) => set("excluded_dates", values.excluded_dates.map((other) => (other.key === row.key ? { ...other, reason: event.target.value } : other)))} />
            </FormField>
            <IconButton type="button" variant="ghost" aria-label={t("schedule.removeDate")} icon={<Trash2 className="text-danger" />} onClick={() => set("excluded_dates", values.excluded_dates.filter((other) => other.key !== row.key))} />
          </div>
        ))}
        {shown("excluded_dates") && (
          <p role="alert" className="type-caption text-danger">
            {shown("excluded_dates")}
          </p>
        )}
        <Button type="button" variant="outline" size="sm" onClick={() => set("excluded_dates", [...values.excluded_dates, { key: rowKey("ex"), date: "", reason: "" }])}>
          <Plus aria-hidden="true" className="size-4" />
          {t("schedule.addDate")}
        </Button>
      </Section>
    </>
  );
}

function WhereStep({
  values,
  set,
  shown,
  problems,
  tried,
}: {
  values: WizardValues;
  set: Setter;
  shown: (key: string) => string | undefined;
  problems: Record<string, string>;
  tried: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const segments = useSegments();
  const tiers = useLoyaltyTiers(values.customer_scopes.some((row) => row.condition_type === "loyalty_tier"));
  const [customerNames, setCustomerNames] = useState<Record<string, string>>({});
  const patchScope = (key: string, change: Partial<WizardValues["customer_scopes"][number]>) => set("customer_scopes", values.customer_scopes.map((row) => (row.key === key ? { ...row, ...change } : row)));

  return (
    <>
      <Section title={t("where.channels")} description={t("where.channelsHint")}>
        <label className="flex items-center justify-between gap-4 type-body-sm text-fg">
          <span>{t("where.allChannels")}</span>
          <Switch checked={values.all_channels} onCheckedChange={(value) => set("all_channels", value)} />
        </label>
        {!values.all_channels && <ChoicePills label={t("where.channels")} value={values.channels} onChange={(ids) => set("channels", ids)} options={CHANNELS.map((value) => ({ value, label: t(`channels.${value}`) }))} />}
        {shown("channels") && (
          <p role="alert" className="type-caption text-danger">
            {shown("channels")}
          </p>
        )}
      </Section>

      <Section title={t("where.branches")} description={t("where.branchesHint")}>
        <label className="flex items-center justify-between gap-4 type-body-sm text-fg">
          <span>{t("where.allBranches")}</span>
          <Switch checked={values.all_branches} onCheckedChange={(value) => set("all_branches", value)} />
        </label>
        {values.all_branches ? (
          <FormField id="prm-excluded" label={t("where.excludedBranches")}>
            <BranchesPicker label={t("where.excludedBranches")} value={values.excluded_branch_ids} onChange={(ids) => set("excluded_branch_ids", ids)} />
          </FormField>
        ) : (
          <FormField id="prm-branches" label={t("where.pickBranches")} error={shown("branch_ids")}>
            <BranchesPicker label={t("where.pickBranches")} value={values.branch_ids} invalid={Boolean(shown("branch_ids"))} onChange={(ids) => set("branch_ids", ids)} />
          </FormField>
        )}
      </Section>

      <Section title={t("where.customers")} description={t("where.customersHint")}>
        {values.customer_scopes.length === 0 && <p className="type-body-sm text-fg-secondary">{t("where.everyone")}</p>}
        {values.customer_scopes.map((row) => (
          <div key={row.key} className="space-y-3 rounded-card border border-border p-3">
            <div className="flex items-center gap-2">
              <Select
                aria-label={t("where.customerRule")}
                dir={i18n.dir()}
                value={row.condition_type}
                onValueChange={(value) => patchScope(row.key, { condition_type: value as CustomerScopeType, value: "", ids: [] })}
                options={CUSTOMER_SCOPE_TYPES.map((value) => ({ value, label: t(`customerScopes.${value}`) }))}
              />
              <IconButton type="button" variant="ghost" aria-label={t("where.removeCustomerRule")} icon={<Trash2 className="text-danger" />} onClick={() => set("customer_scopes", values.customer_scopes.filter((other) => other.key !== row.key))} />
            </div>
            {row.condition_type === "customer_segment" && (
              <ChoicePills label={t("customerScopes.customer_segment")} value={row.ids} onChange={(ids) => patchScope(row.key, { ids })} options={(segments.data ?? []).map((segment) => ({ value: segment.id, label: segment.name }))} />
            )}
            {row.condition_type === "loyalty_tier" && (
              <TierPills label={t("customerScopes.loyalty_tier")} value={row.ids} onChange={(ids) => patchScope(row.key, { ids })} loading={tiers.isLoading} failed={tiers.isError} options={tierOptions(tiers.data ?? [])} />
            )}
            {row.condition_type === "specific_customer" && (
              <div className="space-y-2">
                <CustomerPicker
                  id={`${row.key}-customer`}
                  value=""
                  label={t("customerScopes.specific_customer")}
                  onPick={(customer) => {
                    if (!customer || row.ids.includes(customer.id)) return;

                    setCustomerNames((current) => ({ ...current, [customer.id]: customer.name }));
                    patchScope(row.key, { ids: [...row.ids, customer.id] });
                  }}
                />
                {row.ids.length > 0 && (
                  <ul className="flex flex-wrap gap-2">
                    {row.ids.map((id) => (
                      <li key={id} className="inline-flex items-center gap-1 rounded-chip border border-border bg-surface-muted py-1 ps-3 pe-1 type-caption text-fg">
                        <bdi>{customerNames[id] ?? t("where.savedCustomer")}</bdi>
                        <IconButton type="button" size="sm" variant="ghost" aria-label={t("common.remove")} icon={<Trash2 className="size-3.5" />} onClick={() => patchScope(row.key, { ids: row.ids.filter((other) => other !== id) })} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {(row.condition_type === "has_birthday_within_days" || row.condition_type === "lifetime_spend_gte") && (
              <Input
                aria-label={t(`customerScopes.${row.condition_type}`)}
                inputMode={row.condition_type === "lifetime_spend_gte" ? "decimal" : "numeric"}
                dir="ltr"
                value={row.value}
                onChange={(event) => patchScope(row.key, { value: event.target.value })}
              />
            )}
            {row.condition_type === "is_first_order" && <p className="type-caption text-fg-secondary">{t("where.firstOrderHint")}</p>}
            {tried && problems[`customer.${row.key}`] && (
              <p role="alert" className="type-caption text-danger">
                {t(problems[`customer.${row.key}`] ?? "")}
              </p>
            )}
          </div>
        ))}
        <Button type="button" variant="outline" size="sm" onClick={() => set("customer_scopes", [...values.customer_scopes, { key: rowKey("cs"), condition_type: "is_first_order", value: "", ids: [] }])}>
          <Plus aria-hidden="true" className="size-4" />
          {t("where.addCustomerRule")}
        </Button>
      </Section>
    </>
  );
}

function LimitsStep({
  values,
  set,
  shown,
  problems,
  tried,
}: {
  values: WizardValues;
  set: Setter;
  shown: (key: string) => string | undefined;
  problems: Record<string, string>;
  tried: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const used = new Set(values.limits.map((row) => row.limit_type));
  const free = LIMIT_TYPES.find((type) => !used.has(type));

  return (
    <Section title={t("limits.title")} description={t("limits.hint")}>
      {values.limits.map((row) => (
        <div key={row.key} className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 flex-1">
              <Select
                aria-label={t("limits.type")}
                dir={i18n.dir()}
                value={row.limit_type}
                onValueChange={(value) => set("limits", values.limits.map((other) => (other.key === row.key ? { ...other, limit_type: value as LimitType } : other)))}
                options={LIMIT_TYPES.filter((type) => type === row.limit_type || !used.has(type)).map((value) => ({ value, label: t(`limitTypes.${value}`) }))}
              />
            </div>
            <Input
              aria-label={t("limits.value")}
              className="w-36"
              inputMode={MONEY_LIMITS.includes(row.limit_type) ? "decimal" : "numeric"}
              dir="ltr"
              value={row.limit_value}
              onChange={(event) => set("limits", values.limits.map((other) => (other.key === row.key ? { ...other, limit_value: event.target.value } : other)))}
            />
            <IconButton type="button" variant="ghost" aria-label={t("limits.remove")} icon={<Trash2 className="text-danger" />} onClick={() => set("limits", values.limits.filter((other) => other.key !== row.key))} />
          </div>
          {tried && problems[`limit.${row.key}`] && <p className="type-caption text-danger">{t(problems[`limit.${row.key}`] ?? "")}</p>}
        </div>
      ))}
      {free && values.limits.length < 12 && (
        <Button type="button" variant="outline" size="sm" onClick={() => set("limits", [...values.limits, { key: rowKey("lim"), limit_type: free, limit_value: "" }])}>
          <Plus aria-hidden="true" className="size-4" />
          {t("limits.add")}
        </Button>
      )}
      {values.limits.length === 0 && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-warning p-3 type-body-sm text-fg">
          <span>
            {t("limits.noLimits")}
            <span className="block type-caption text-fg-secondary">{t("limits.noLimitsHint")}</span>
          </span>
          <Switch checked={values.no_limits_confirmed} onCheckedChange={(value) => set("no_limits_confirmed", value)} />
        </label>
      )}
      {shown("limits") && (
        <p role="alert" className="type-caption text-danger">
          {shown("limits")}
        </p>
      )}
    </Section>
  );
}

function StackingStep({
  values,
  set,
  shown,
  readOnly,
}: {
  values: WizardValues;
  set: Setter;
  shown: (key: string) => string | undefined;
  readOnly: boolean;
}) {
  const { t } = useTranslation("restaurant/promotions");

  return (
    <Section title={t("stacking.title")} description={t("stacking.hint")}>
      {readOnly && <InfoBanner tone="info" title={t("stacking.readOnly")} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="prm-priority" label={t("stacking.priority")} description={t("stacking.priorityHint")} error={shown("priority")}>
          <Input id="prm-priority" inputMode="numeric" dir="ltr" disabled={readOnly} value={values.priority} onChange={(event) => set("priority", event.target.value)} />
        </FormField>
        <FormField id="prm-basis" label={t("stacking.basis")}>
          <Select
            aria-label={t("stacking.basis")}
            dir={i18n.dir()}
            disabled={readOnly}
            value={values.stack_basis}
            onValueChange={(value) => set("stack_basis", value as WizardValues["stack_basis"])}
            options={STACK_BASIS.map((value) => ({ value, label: t(`stacking.bases.${value}`) }))}
          />
        </FormField>
      </div>
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label={t("stacking.exclusivity")}>
        {EXCLUSIVITY.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={values.exclusivity === value}
            disabled={readOnly}
            onClick={() => set("exclusivity", value)}
            className={`rounded-card border-2 p-3 text-start focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-60 ${values.exclusivity === value ? "border-brand-primary bg-brand-soft" : "border-border bg-surface"}`}
          >
            <span className="block type-label text-fg">{t(`stacking.modes.${value}`)}</span>
            <span className="block type-caption text-fg-secondary">{t(`stacking.modeHints.${value}`)}</span>
          </button>
        ))}
      </div>
      {values.exclusivity !== "stackable" && (
        <FormField id="prm-group" label={t("stacking.group")} description={t("stacking.groupHint")} required={values.exclusivity === "exclusive_in_group"} error={shown("stacking_group")}>
          <Input id="prm-group" maxLength={60} disabled={readOnly} value={values.stacking_group} onChange={(event) => set("stacking_group", event.target.value)} />
        </FormField>
      )}
    </Section>
  );
}

function ReviewStep({
  values,
}: {
  values: WizardValues;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const names = useMenuNames();
  const lines: [string, string][] = [
    [t("basics.nameAr"), values.name_ar],
    [t("basics.typeTitle"), t(`types.${values.promo_type}`)],
    [t("basics.applyOn"), values.apply_on === "item" ? t("basics.onItem") : t("basics.onOrder")],
    [t("review.coupon"), values.requires_coupon ? t("common.yes") : t("common.no")],
    [t("review.items"), values.item_ids.length || values.category_ids.length ? [...values.item_ids.map(names.item), ...values.category_ids.map(names.category)].join("، ") : t("review.allMenu")],
    [t("review.conditions"), t("review.conditionsCount", { count: values.conditions.length })],
    [t("review.benefits"), values.benefits.map((row) => t(`benefitTypes.${row.benefit_type}`)).join("، ") || "—"],
    [t("review.period"), values.valid_from || values.valid_to ? `${values.valid_from.replace("T", " ") || "…"} → ${values.valid_to.replace("T", " ") || "…"}` : t("list.always")],
    [t("review.windows"), values.windows.length ? t("review.windowsCount", { count: values.windows.length }) : t("schedule.allDay")],
    [t("where.channels"), values.all_channels ? t("where.allChannels") : values.channels.map((value) => t(`channels.${value}`)).join("، ")],
    [t("where.branches"), values.all_branches ? t("where.allBranches") : t("review.branchesCount", { count: values.branch_ids.length })],
    [t("limits.title"), values.limits.length ? values.limits.map((row) => `${t(`limitTypes.${row.limit_type}`)}: ${row.limit_value}`).join(" · ") : t("limits.none")],
    [t("stacking.exclusivity"), t(`stacking.modes.${values.exclusivity}`)],
  ];

  return (
    <Section title={t("review.title")} description={t("review.hint")}>
      <dl className="divide-y divide-border rounded-card border border-border">
        {lines.map(([label, value]) => (
          <div key={label} className="grid gap-1 p-3 sm:grid-cols-3">
            <dt className="type-caption text-fg-secondary">{label}</dt>
            <dd className="type-body-sm text-fg sm:col-span-2">
              <bdi>{value}</bdi>
            </dd>
          </div>
        ))}
      </dl>
      <p className="type-caption text-fg-secondary">{t("review.afterSave")}</p>
    </Section>
  );
}

function EditLoader({
  id,
}: {
  id: string;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const promotion = usePromotion(id);
  const definition = useDefinition(id);

  if (promotion.isError || definition.isError) {
    const error = promotion.error ?? definition.error;

    return <QueryErrorState error={error} onRetry={() => void Promise.all([promotion.refetch(), definition.refetch()])} />;
  }

  if (!promotion.data || !definition.data || promotion.isPlaceholderData) return <Skeleton className="h-96 w-full" />;

  if (!isEditableStatus(promotion.data.status)) return <InfoBanner tone="warning" title={t("wizard.notEditable")} description={t("wizard.notEditableHint")} />;

  const { values, complex, extraRules } = wizardFromDefinition(definition.data);
  const notice = complex ? t("wizard.complexConditions") : extraRules ? t("wizard.extraRules", { count: extraRules }) : undefined;

  return <Wizard key={promotion.data.updated_at ?? id} initial={values} promotion={promotion.data} ruleId={definition.data.rules[0]?.id || null} notice={notice} />;
}

export function PromotionWizardPage() {
  const { id } = useParams();
  const canCreate = useHeadOfficeCan(PRM.create);
  const canUpdate = useHeadOfficeCan(PRM.update);

  if (id ? !canUpdate : !canCreate) return <ForbiddenContent />;

  return id ? <EditLoader id={id} /> : <Wizard initial={emptyWizard()} promotion={null} ruleId={null} />;
}
