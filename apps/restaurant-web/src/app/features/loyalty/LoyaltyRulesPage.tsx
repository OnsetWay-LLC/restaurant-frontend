import {
  useState,
} from "react";

import {
  Pencil,
  Play,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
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
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  EmptyLine,
  TableScroll,
} from "../crm/crm-ui";

import {
  flattenCategories,
  useCategories,
} from "../menu/categories/categories";

import {
  Section,
} from "../menu/menu-ui";

import {
  LOY,
  useBonusRules,
  useCategoryRates,
  useDeleteCategoryRate,
  useLoyaltyTiers,
  useRecomputeAll,
  useRunJobs,
  useSaveBonusRule,
  useSaveCategoryRate,
  useSetMultiplier,
  type BonusRule,
  type CategoryRate,
  type LoyaltyTier,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  BONUS_TYPES,
  bonusPointsProblem,
  earnRateProblem,
  multiplierProblem,
  type BonusType,
} from "./loyalty-logic";

import {
  ActiveBadge,
} from "./loyalty-ui";

import {
  usePoints,
} from "./loyalty-hooks";

// ---------- category rates ----------
function RateSheet({
  rate,
  taken,
  onClose,
}: {
  rate: CategoryRate | null;
  taken: string[];
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const save = useSaveCategoryRate();
  const categories = useCategories(!rate);
  const [category, setCategory] = useState(rate?.category_id ?? "");
  const [value, setValue] = useState(rate ? String(Number(rate.earn_rate)) : "");
  const [active, setActive] = useState(rate?.is_active ?? true);
  const [tried, setTried] = useState(false);
  const problem = earnRateProblem(value);
  const options = flattenCategories(categories.data ?? []).filter((row) => row.status === "active" && !taken.includes(row.id));

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={rate ? t("rules.editRate") : t("rules.addRate")}
      description={t("rules.rateHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(value) || Boolean(category)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem || (!rate && !category)) return;

        try {
          await save.mutateAsync(rate ? { id: rate.id, body: { earn_rate: value.trim(), is_active: active } } : { body: { category_id: category, earn_rate: value.trim() } });
          toast.success(t("rules.rateSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {rate ? (
        <p className="type-body-sm font-semibold text-fg">{rate.category_name ?? "—"}</p>
      ) : (
        <FormField id="loy-rate-category" label={t("rules.category")} required error={tried && !category ? t("errors.category") : undefined}>
          <Select aria-label={t("rules.category")} dir={i18n.dir()} value={category || undefined} placeholder={t("rules.chooseCategory")} isInvalid={tried && !category} onValueChange={setCategory} options={options.map((row) => ({ value: row.id, label: row.name }))} />
        </FormField>
      )}
      <FormField id="loy-rate-value" label={t("rules.earnRate")} description={t("rules.earnRateHint")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="loy-rate-value" inputMode="decimal" dir="ltr" value={value} onChange={(event) => setValue(event.target.value)} />
      </FormField>
      {rate && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          {t("common.active")}
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}
    </FormSheet>
  );
}

function CategoryRates() {
  const { t } = useTranslation("restaurant/loyalty");
  const canEdit = useCan(LOY.settings);
  const showError = useLoyErrorToast();
  const query = useCategoryRates();
  const remove = useDeleteCategoryRate();
  const [editing, setEditing] = useState<CategoryRate | "new" | null>(null);
  const [deleting, setDeleting] = useState<CategoryRate | null>(null);
  const rows = query.data ?? [];

  return (
    <Section
      title={t("rules.rates")}
      description={t("rules.ratesHint")}
      aside={canEdit ? <Button variant="outline" onClick={() => setEditing("new")}><Plus aria-hidden="true" className="size-4" />{t("rules.addRate")}</Button> : undefined}
    >
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-20 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("rules.noRates")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("rules.category")}</TableHead>
                <TableHead className="text-end">{t("rules.earnRate")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canEdit && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><bdi>{row.category_name ?? "—"}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums"><bdi dir="ltr">{Number(row.earn_rate)}</bdi></TableCell>
                  <TableCell><ActiveBadge active={row.is_active} /></TableCell>
                  {canEdit && (
                    <TableCell>
                      <div className="flex justify-end gap-1">
                        <IconButton size="sm" variant="ghost" icon={<Pencil className="size-4" />} aria-label={t("common.edit")} onClick={() => setEditing(row)} />
                        <IconButton size="sm" variant="ghost" icon={<Trash2 className="size-4 text-danger" />} aria-label={t("common.delete")} onClick={() => setDeleting(row)} />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {editing && <RateSheet rate={editing === "new" ? null : editing} taken={rows.map((row) => row.category_id)} onClose={() => setEditing(null)} />}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title={t("rules.deleteRateTitle")}
          description={t("rules.deleteRateHint", { name: deleting.category_name ?? "" })}
          cancelLabel={t("common.back")}
          confirmLabel={t("common.delete")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.success(t("rules.rateDeleted"));
            setDeleting(null);
          }}
          onConfirmError={showError}
        />
      )}
    </Section>
  );
}

// ---------- tier multipliers ----------
function TierRow({
  tier,
  canEdit,
}: {
  tier: LoyaltyTier;
  canEdit: boolean;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const save = useSetMultiplier();
  const initial = tier.earn_multiplier === null || tier.earn_multiplier === undefined ? "1" : String(Number(tier.earn_multiplier));
  const [value, setValue] = useState(initial);
  const problem = multiplierProblem(value);
  const id = tier.tier_id ?? tier.id ?? "";

  return (
    <TableRow>
      <TableCell><bdi>{tier.name ?? tier.tier_name ?? "—"}</bdi></TableCell>
      <TableCell>
        {canEdit ? (
          <div className="flex items-center gap-2">
            <Input aria-label={t("rules.multiplier")} inputMode="decimal" dir="ltr" className="w-28" value={value} isInvalid={Boolean(problem)} onChange={(event) => setValue(event.target.value)} />
            <Button
              size="sm"
              variant="outline"
              disabled={Boolean(problem) || value.trim() === initial || save.isPending}
              onClick={() =>
                void save
                  .mutateAsync({ tierId: id, value: value.trim() })
                  .then(() => toast.success(t("rules.multiplierSaved")))
                  .catch(showError)
              }
            >
              {t("common.save")}
            </Button>
          </div>
        ) : (
          <bdi dir="ltr" className="tabular-nums">× {initial}</bdi>
        )}
      </TableCell>
    </TableRow>
  );
}

function TierMultipliers() {
  const { t } = useTranslation("restaurant/loyalty");
  const canEdit = useCan(LOY.settings);
  const query = useLoyaltyTiers();
  const rows = [...(query.data ?? [])].sort((a, b) => (a.priority ?? 0) - (b.priority ?? 0));

  return (
    <Section title={t("rules.tiers")} description={t("rules.tiersHint")}>
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-20 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("rules.noTiers")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("rules.tier")}</TableHead>
                <TableHead>{t("rules.multiplier")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TierRow key={`${row.tier_id ?? row.id}-${String(row.earn_multiplier)}`} tier={row} canEdit={canEdit} />
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
    </Section>
  );
}

// ---------- bonus rules ----------
function BonusSheet({
  type,
  rule,
  onClose,
}: {
  type: BonusType;
  rule: BonusRule | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const save = useSaveBonusRule();
  const [points, setPoints] = useState(rule ? String(rule.points) : "");
  const [active, setActive] = useState(rule?.is_active ?? true);
  const [tried, setTried] = useState(false);
  const problem = bonusPointsProblem(points);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(`rules.bonusTypes.${type}`)}
      description={t(`rules.bonusHints.${type}`)}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={points !== (rule ? String(rule.points) : "") || active !== (rule?.is_active ?? true)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await save.mutateAsync(rule ? { id: rule.id, body: { points: Number(points), is_active: active } } : { body: { bonus_type: type, points: Number(points) } });
          toast.success(t("rules.bonusSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="loy-bonus-points" label={t("rules.points")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="loy-bonus-points" inputMode="numeric" dir="ltr" value={points} onChange={(event) => setPoints(event.target.value)} />
      </FormField>
      {rule && (
        <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
          {t("common.active")}
          <Switch checked={active} onCheckedChange={setActive} />
        </label>
      )}
    </FormSheet>
  );
}

function BonusRules() {
  const { t } = useTranslation("restaurant/loyalty");
  const canEdit = useCan(LOY.settings);
  const points = usePoints();
  const query = useBonusRules();
  const [editing, setEditing] = useState<BonusType | null>(null);
  const rules = query.data ?? [];

  return (
    <Section title={t("rules.bonus")} description={t("rules.bonusHint")}>
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-20 w-full" />
      ) : (
        <ul className="divide-y divide-border">
          {BONUS_TYPES.map((type) => {
            const rule = rules.find((row) => row.bonus_type === type) ?? null;

            return (
              <li key={type} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="type-body-sm font-semibold text-fg">{t(`rules.bonusTypes.${type}`)}</p>
                  <p className="type-caption text-fg-secondary">{rule ? t("rules.bonusPoints", { points: points(rule.points) }) : t("rules.bonusOff")}</p>
                </div>
                <div className="flex items-center gap-2">
                  {rule && <ActiveBadge active={rule.is_active} />}
                  {canEdit && (
                    <Button size="sm" variant="outline" onClick={() => setEditing(type)}>
                      {rule ? t("common.edit") : t("rules.enableBonus")}
                    </Button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {editing && <BonusSheet type={editing} rule={rules.find((row) => row.bonus_type === editing) ?? null} onClose={() => setEditing(null)} />}
    </Section>
  );
}

// ---------- maintenance ----------
function Maintenance() {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const jobs = useRunJobs();
  const recompute = useRecomputeAll();
  const [confirm, setConfirm] = useState<"jobs" | "check" | "fix" | null>(null);

  return (
    <Section title={t("rules.maintenance")} description={t("rules.maintenanceHint")}>
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => setConfirm("jobs")}>
          <Play aria-hidden="true" className="size-4" />
          {t("rules.runJobs")}
        </Button>
        <Button variant="outline" onClick={() => setConfirm("check")}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("rules.recheck")}
        </Button>
        <Button variant="outline" onClick={() => setConfirm("fix")}>
          <RefreshCw aria-hidden="true" className="size-4" />
          {t("rules.recomputeFix")}
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={t(`rules.confirm.${confirm}`)}
          description={t(`rules.confirm.${confirm}Hint`)}
          cancelLabel={t("common.back")}
          confirmLabel={t("rules.run")}
          confirmLoadingLabel={t("rules.running")}
          confirmVariant={confirm === "fix" ? "destructive" : "primary"}
          onConfirm={async () => {
            if (confirm === "jobs") {
              const result = await jobs.mutateAsync();

              if (result?.skipped) toast.info(t("rules.jobsBusy"));
              else toast.success(t("rules.jobsDone"));
            } else {
              const result = await recompute.mutateAsync(confirm === "fix");
              const mismatches = Number(result?.mismatches ?? result?.mismatched ?? (Array.isArray(result?.items) ? result.items.length : 0));

              toast.success(confirm === "fix" ? t("rules.fixed", { count: mismatches }) : t("rules.checked", { count: mismatches }));
            }

            setConfirm(null);
          }}
          onConfirmError={showError}
        />
      )}
    </Section>
  );
}

/*
 * ==========================================
 * EARNING RULES — /loyalty/rules (§1)
 * ==========================================
 *
 * Per-category earn rates, tier multipliers,
 * bonus points, and the owner's maintenance
 * buttons.
 */
export function LoyaltyRulesPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const canSettings = useCan(LOY.settings);

  return (
    <section className="space-y-5">
      <PageHeader title={t("rules.title")} description={t("rules.description")} />
      <CategoryRates />
      <TierMultipliers />
      <BonusRules />
      {canSettings && <Maintenance />}
    </section>
  );
}
