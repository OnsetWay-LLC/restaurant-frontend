import {
  useState,
} from "react";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Coins,
  Crown,
  Download,
  Hourglass,
  KeyRound,
  Plus,
  RefreshCw,
  Scale,
  Sparkles,
  Trash2,
  UserMinus,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  Checkbox,
  ConfirmDialog,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Meter,
  SegmentedControl,
  Select,
  Skeleton,
  StatTile,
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
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useBranchName,
} from "../crm/crm-common";

import {
  BranchField,
  EmptyLine,
  TablePager,
  TableScroll,
} from "../crm/crm-ui";

import {
  Section,
} from "../menu/menu-ui";

import {
  Fact,
} from "../pos/pos-ui";

import {
  downloadStatement,
  LOY,
  useAdjustments,
  useAdjustPoints,
  useClearPin,
  useCustomerLoyalty,
  useEnroll,
  useExtendLot,
  useGrantTier,
  useLoyaltyProgress,
  useLoyaltySettings,
  useLoyaltyTiers,
  usePointsLots,
  usePointsTx,
  useRecomputeCustomer,
  useRevokeGrant,
  useSetPin,
  useTierGrants,
  useUnenroll,
  type LoyaltySummary,
  type PointsLot,
  type TierGrant,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  ADJUSTMENT_TONE,
  ENROLL_CHANNELS,
  grantProblems,
  hasProblems,
  isFullSummary,
  needsOwnerApproval,
  pinProblem,
  pointsAdjustBody,
  pointsAdjustProblems,
  progressPercent,
  signedPoints,
  TX_TYPES,
  type EnrollChannel,
  type GrantValues,
  type PointsAdjustValues,
} from "./loyalty-logic";

import {
  ExtendSheet,
  ReasonSheet,
} from "./loyalty-ui";

import {
  useKeyedSubmit,
  usePoints,
} from "./loyalty-hooks";

interface TabProps {
  customerId: string;
  locked: boolean;
}

// ---------- sheets ----------
function EnrollSheet({
  customerId,
  onClose,
}: {
  customerId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const enroll = useEnroll();
  const [consent, setConsent] = useState(false);
  const [channel, setChannel] = useState<EnrollChannel>("phone");
  const [branch, setBranch] = useState("");
  const [tried, setTried] = useState(false);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("member.enrollTitle")}
      description={t("member.enrollHint")}
      submitLabel={t("member.enroll")}
      isSubmitting={enroll.isPending}
      isDirty={consent}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!consent) return;

        try {
          await enroll.mutateAsync({ id: customerId, body: { consent: true, channel, ...(branch ? { branch_id: branch } : {}) } });
          toast.success(t("member.enrolled"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="loy-enroll-channel" label={t("member.channel")}>
        <Select aria-label={t("member.channel")} dir={i18n.dir()} value={channel} onValueChange={(value) => setChannel(value as EnrollChannel)} options={ENROLL_CHANNELS.map((value) => ({ value, label: t(`member.channels.${value}`) }))} />
      </FormField>
      <FormField id="loy-enroll-branch" label={t("common.branch")} description={t("member.branchHint")}>
        <BranchField id="loy-enroll-branch" label={t("common.branch")} value={branch} onChange={setBranch} />
      </FormField>
      <label className="flex items-start gap-3 rounded-card border border-border p-3 type-body-sm text-fg">
        <Checkbox checked={consent} onCheckedChange={(checked) => setConsent(checked === true)} aria-invalid={tried && !consent} />
        <span>
          {t("member.consent")}
          {tried && !consent && <span className="block type-caption text-danger">{t("errors.consent")}</span>}
        </span>
      </label>
    </FormSheet>
  );
}

function AdjustSheet({
  customerId,
  onClose,
}: {
  customerId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const canView = useCan(LOY.view);
  const settings = useLoyaltySettings(canView);
  const adjust = useAdjustPoints();
  const keyed = useKeyedSubmit();
  const [values, setValues] = useState<PointsAdjustValues>({ direction: "in", points: "", branch_id: "", reason: "" });
  const [tried, setTried] = useState(false);
  const problems = pointsAdjustProblems(values);
  const shown = (key: keyof PointsAdjustValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const rawCap = settings.data?.current.manager_adjust_cap;
  const cap = rawCap === null || rawCap === undefined ? null : Number(rawCap);
  const overCap = needsOwnerApproval(values.points, cap);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("member.adjustTitle")}
      description={t("member.adjustHint")}
      submitLabel={overCap ? t("member.sendForApproval") : t("member.adjust")}
      isSubmitting={adjust.isPending}
      isDirty={Boolean(values.points || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (hasProblems(problems)) return;

        try {
          const result = (await adjust.mutateAsync({ id: customerId, body: pointsAdjustBody(values), key: keyed.key })) as { status?: string } | null;

          keyed.settle();
          toast.success(result?.status === "pending" ? t("member.adjustPending") : t("member.adjusted"));
          onClose();
        } catch (error) {
          keyed.settle(error);
          showError(error);
        }
      }}
    >
      <FormField id="loy-adjust-direction" label={t("member.direction")}>
        <SegmentedControl
          aria-label={t("member.direction")}
          dir={i18n.dir()}
          value={values.direction}
          onValueChange={(value) => setValues({ ...values, direction: value as "in" | "out" })}
          options={[{ value: "in", label: t("member.add") }, { value: "out", label: t("member.deduct") }]}
        />
      </FormField>
      <FormField id="loy-adjust-points" label={t("member.points")} required error={shown("points")}>
        <Input id="loy-adjust-points" inputMode="numeric" dir="ltr" value={values.points} onChange={(event) => setValues({ ...values, points: event.target.value })} />
      </FormField>
      {overCap && <InfoBanner tone="warning" title={t("member.overCap", { cap: cap ?? 0 })} />}
      <FormField id="loy-adjust-branch" label={t("common.branch")} required error={shown("branch_id")}>
        <BranchField id="loy-adjust-branch" label={t("common.branch")} value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(branch_id) => setValues({ ...values, branch_id })} />
      </FormField>
      <FormField id="loy-adjust-reason" label={t("common.reason")} required error={shown("reason")}>
        <Textarea id="loy-adjust-reason" rows={3} maxLength={300} value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function PinSheet({
  customerId,
  hasPin,
  onClose,
}: {
  customerId: string;
  hasPin: boolean;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const setPin = useSetPin();
  const [pin, setValue] = useState("");
  const [current, setCurrent] = useState("");
  const [tried, setTried] = useState(false);
  const problem = pinProblem(pin);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={hasPin ? t("member.changePin") : t("member.setPin")}
      description={t("member.pinHint")}
      submitLabel={t("common.save")}
      isSubmitting={setPin.isPending}
      isDirty={Boolean(pin)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await setPin.mutateAsync({ id: customerId, body: { pin: pin.trim(), ...(current.trim() ? { current_pin: current.trim() } : {}) } });
          toast.success(t("member.pinSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      {hasPin && (
        <FormField id="loy-pin-current" label={t("member.currentPin")} description={t("member.currentPinHint")}>
          <Input id="loy-pin-current" type="password" inputMode="numeric" dir="ltr" autoComplete="off" maxLength={6} value={current} onChange={(event) => setCurrent(event.target.value)} />
        </FormField>
      )}
      <FormField id="loy-pin-new" label={t("member.newPin")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="loy-pin-new" type="password" inputMode="numeric" dir="ltr" autoComplete="off" maxLength={6} value={pin} onChange={(event) => setValue(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

function GrantSheet({
  customerId,
  onClose,
}: {
  customerId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const tiers = useLoyaltyTiers();
  const grant = useGrantTier();
  const [values, setValues] = useState<GrantValues>({ tier_id: "", valid_until: "", reason: "" });
  const [tried, setTried] = useState(false);
  const problems = grantProblems(values);
  const shown = (key: keyof GrantValues) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("grants.add")}
      description={t("grants.hint")}
      submitLabel={t("grants.grant")}
      isSubmitting={grant.isPending}
      isDirty={Boolean(values.tier_id || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (hasProblems(problems)) return;

        try {
          await grant.mutateAsync({ id: customerId, body: { tier_id: values.tier_id, reason: values.reason.trim(), ...(values.valid_until ? { valid_until: new Date(`${values.valid_until}T23:59:59`).toISOString() } : {}) } });
          toast.success(t("grants.granted"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="loy-grant-tier" label={t("member.tier")} required error={shown("tier_id")}>
        <Select
          aria-label={t("member.tier")}
          dir={i18n.dir()}
          value={values.tier_id || undefined}
          placeholder={t("grants.chooseTier")}
          isInvalid={Boolean(shown("tier_id"))}
          onValueChange={(tier_id) => setValues({ ...values, tier_id })}
          options={(tiers.data ?? []).map((row) => ({ value: row.tier_id ?? row.id ?? "", label: row.name ?? row.tier_name ?? "—" }))}
        />
      </FormField>
      <FormField id="loy-grant-until" label={t("grants.validUntil")} description={t("grants.validUntilHint")} error={shown("valid_until")}>
        <Input id="loy-grant-until" type="date" value={values.valid_until} onChange={(event) => setValues({ ...values, valid_until: event.target.value })} />
      </FormField>
      <FormField id="loy-grant-reason" label={t("common.reason")} required error={shown("reason")}>
        <Textarea id="loy-grant-reason" rows={2} maxLength={300} value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

// ---------- sections ----------
function SummaryTiles({
  summary,
}: {
  summary: LoyaltySummary;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const points = usePoints();

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("member.balance")} value={points(summary.balance)} tone={summary.negative ? "danger" : Number(summary.balance ?? 0) > 0 ? "success" : "neutral"} />
        <StatTile icon={<Sparkles aria-hidden="true" className="size-5" />} label={t("member.available")} value={points(summary.available)} />
        <StatTile icon={<Scale aria-hidden="true" className="size-5" />} label={t("member.value")} value={summary.value ? format(summary.value) : "—"} />
        <StatTile
          icon={<Hourglass aria-hidden="true" className="size-5" />}
          label={summary.expiring_soon ? t("member.expiringWithin", { count: summary.expiring_soon.within_days }) : t("member.nextExpiry")}
          value={summary.expiring_soon?.points ? points(summary.expiring_soon.points) : summary.next_expiry_at ? formatDate(summary.next_expiry_at, language) : "—"}
          tone={summary.expiring_soon?.points ? "warning" : "neutral"}
        />
      </div>
      {summary.negative && <InfoBanner tone="danger" title={t("member.negative")} />}
      {summary.lifetime && (
        <Section title={t("member.lifetime")}>
          <dl className="grid gap-4 sm:grid-cols-4">
            <Fact label={t("member.earned")} value={points(summary.lifetime.earned)} />
            <Fact label={t("member.redeemed")} value={points(summary.lifetime.redeemed)} />
            <Fact label={t("member.expired")} value={points(summary.lifetime.expired)} />
            <Fact label={t("member.since")} value={summary.enrolled_at ? formatDate(summary.enrolled_at, language) : "—"} />
          </dl>
        </Section>
      )}
    </>
  );
}

function TierLine({
  summary,
  customerId,
}: {
  summary: LoyaltySummary;
  customerId: string;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const progress = useLoyaltyProgress(customerId, summary.enrolled);
  const data = progress.data;
  const target = data?.spend_target ?? data?.visits_target;
  const current = data?.spend_target !== undefined ? data?.spend : data?.visits;
  const percent = progressPercent(current as number | string | null | undefined, target as number | string | null | undefined);

  return (
    <Section title={t("member.tier")}>
      <div className="flex flex-wrap items-center gap-2">
        {summary.tier ? (
          <Badge variant="primary">
            <Crown aria-hidden="true" className="me-1 size-3.5" />
            {summary.tier.name}
          </Badge>
        ) : (
          <span className="type-body-sm text-fg-secondary">{t("member.noTier")}</span>
        )}
        {summary.tier?.source && <span className="type-caption text-fg-secondary">{t(`member.tierSources.${summary.tier.source}`, { defaultValue: t("member.tierSources.auto") })}</span>}
        {summary.tier?.valid_until && <span className="type-caption text-fg-secondary">{t("member.tierUntil", { date: formatDate(summary.tier.valid_until, language) })}</span>}
      </div>
      {data?.next_tier?.name && percent !== null && (
        <div className="space-y-1">
          <Meter value={percent} max={100} label={t("member.progressTo", { tier: data.next_tier.name })} />
          <p className="type-caption text-fg-secondary">{t("member.progressTo", { tier: data.next_tier.name })} · {percent}%</p>
        </div>
      )}
    </Section>
  );
}

function PendingAdjustments({
  customerId,
}: {
  customerId: string;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const query = useAdjustments({ status: "pending", page: 1, limit: 200 });
  const rows = (query.data?.items ?? []).filter((row) => row.customer_id === customerId);

  if (!rows.length) return null;

  return (
    <Section title={t("member.pending")} description={t("member.pendingHint")} aside={<Link to="/loyalty/approvals" className="type-body-sm font-medium text-brand-primary underline-offset-4 hover:underline">{t("member.openApprovals")}</Link>}>
      <ul className="divide-y divide-border">
        {rows.map((row) => (
          <li key={row.id} className="flex items-center justify-between gap-3 py-2 type-body-sm">
            <span className="min-w-0">
              <bdi dir="ltr" className={`font-semibold tabular-nums ${row.points < 0 ? "text-danger" : "text-success"}`}>{signedPoints(row.points, language)}</bdi>
              <span className="ms-2 text-fg-secondary">{row.reason ?? ""}</span>
            </span>
            <Badge variant={ADJUSTMENT_TONE[row.status]}>{t(`approvals.statuses.${row.status}`)}</Badge>
          </li>
        ))}
      </ul>
    </Section>
  );
}

const TX_LIMIT = 25;

function TransactionsSection({
  customerId,
}: {
  customerId: string;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const branchName = useBranchName();
  const [type, setType] = useState("all");
  const [page, setPage] = useState(1);
  const query = usePointsTx(customerId, { type: type === "all" ? undefined : type, page, limit: TX_LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <Section
      title={t("member.history")}
      aside={
        <Select
          aria-label={t("member.txType")}
          dir={i18n.dir()}
          value={type}
          onValueChange={(value) => {
            setType(value);
            setPage(1);
          }}
          options={[{ value: "all", label: t("member.allTypes") }, ...TX_TYPES.map((value) => ({ value, label: t(`member.txTypes.${value}`) }))]}
        />
      }
    >
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-24 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("member.noHistory")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("member.txType")}</TableHead>
                <TableHead className="text-end">{t("member.points")}</TableHead>
                <TableHead className="text-end">{t("member.balanceAfter")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("common.details")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const kind = row.type ?? row.tx_type ?? "";
                const promo = row.meta?.promo_multiplier && Number(row.meta.promo_multiplier) > 1 ? Number(row.meta.promo_multiplier) : null;
                const bonus = row.meta?.promo_bonus_points ?? 0;

                return (
                  <TableRow key={row.id}>
                    <TableCell><bdi>{formatDateTime(row.created_at, language)}</bdi></TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5">
                        {row.points < 0 ? <ArrowUpRight aria-hidden="true" className="size-4 text-danger" /> : <ArrowDownLeft aria-hidden="true" className="size-4 text-success" />}
                        {t(`member.txTypes.${kind}`, { defaultValue: t("member.txTypes.other") })}
                      </span>
                    </TableCell>
                    <TableCell className={`text-end tabular-nums ${row.points < 0 ? "text-danger" : "text-success"}`}>
                      <bdi dir="ltr">{signedPoints(row.points, language)}</bdi>
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{row.balance_after === null || row.balance_after === undefined ? "—" : row.balance_after.toLocaleString(language)}</TableCell>
                    <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                    <TableCell className="max-w-xs whitespace-normal">
                      {row.reason && <span className="block type-body-sm text-fg">{row.reason}</span>}
                      {(promo || bonus > 0) && (
                        <span className="flex flex-wrap gap-1">
                          {promo && <Badge variant="info">{t("member.promoMultiplier", { value: promo })}</Badge>}
                          {bonus > 0 && <Badge variant="info">{t("member.promoBonus", { value: bonus.toLocaleString(language) })}</Badge>}
                        </span>
                      )}
                      {row.created_by_name && <span className="block type-caption text-fg-secondary">{row.created_by_name}</span>}
                      {!row.reason && !promo && !bonus && !row.created_by_name && "—"}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <TablePager page={page} total={query.data?.total ?? 0} limit={TX_LIMIT} onPage={setPage} />
    </Section>
  );
}

function LotsSection({
  customerId,
  canExtend,
}: {
  customerId: string;
  canExtend: boolean;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useLoyErrorToast();
  const points = usePoints();
  const query = usePointsLots(customerId);
  const extend = useExtendLot();
  const [extending, setExtending] = useState<PointsLot | null>(null);
  const rows = (query.data ?? []).filter((row) => Number(row.remaining ?? row.remaining_points ?? row.points) > 0);

  return (
    <Section title={t("member.lots")} description={t("member.lotsHint")}>
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-20 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("member.noLots")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("member.earnedAt")}</TableHead>
                <TableHead className="text-end">{t("member.points")}</TableHead>
                <TableHead className="text-end">{t("member.remaining")}</TableHead>
                <TableHead>{t("member.expiresAt")}</TableHead>
                {canExtend && <TableHead className="w-24" />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const earned = row.earned_at ?? row.created_at;

                return (
                  <TableRow key={row.id}>
                    <TableCell>{earned ? formatDate(earned, language) : "—"}</TableCell>
                    <TableCell className="text-end tabular-nums">{points(row.points)}</TableCell>
                    <TableCell className="text-end tabular-nums">{points(row.remaining ?? row.remaining_points)}</TableCell>
                    <TableCell>{row.expires_at ? formatDate(row.expires_at, language) : "—"}</TableCell>
                    {canExtend && (
                      <TableCell>
                        <Button size="sm" variant="ghost" onClick={() => setExtending(row)}>
                          {t("member.extend")}
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      {extending && (
        <ExtendSheet
          title={t("member.extendTitle")}
          current={extending.expires_at}
          onClose={() => setExtending(null)}
          onSubmit={async (body) => {
            try {
              await extend.mutateAsync({ lotId: extending.id, body });
              toast.success(t("member.extended"));
              setExtending(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
    </Section>
  );
}

function GrantsSection({
  customerId,
  canGrant,
}: {
  customerId: string;
  canGrant: boolean;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const showError = useLoyErrorToast();
  const query = useTierGrants(customerId);
  const revoke = useRevokeGrant();
  const [adding, setAdding] = useState(false);
  const [revoking, setRevoking] = useState<TierGrant | null>(null);
  const rows = (query.data ?? []).filter((row) => !row.revoked_at);

  return (
    <Section
      title={t("grants.title")}
      description={t("grants.description")}
      aside={canGrant ? <Button variant="outline" onClick={() => setAdding(true)}><Plus aria-hidden="true" className="size-4" />{t("grants.add")}</Button> : undefined}
    >
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-16 w-full" />
      ) : rows.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("grants.none")}</p>
      ) : (
        <ul className="divide-y divide-border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-center justify-between gap-3 py-2">
              <span className="min-w-0 type-body-sm">
                <span className="font-semibold text-fg">{row.tier_name ?? row.name ?? "—"}</span>
                <span className="block type-caption text-fg-secondary">
                  {[row.valid_until ? t("member.tierUntil", { date: formatDate(row.valid_until, language) }) : t("grants.noEnd"), row.reason, row.created_by_name].filter(Boolean).join(" · ")}
                </span>
              </span>
              {canGrant && <IconButton size="sm" variant="ghost" icon={<Trash2 className="size-4 text-danger" />} aria-label={t("grants.revoke")} onClick={() => setRevoking(row)} />}
            </li>
          ))}
        </ul>
      )}
      {adding && <GrantSheet customerId={customerId} onClose={() => setAdding(false)} />}
      {revoking && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRevoking(null)}
          title={t("grants.revokeTitle")}
          description={t("grants.revokeHint", { tier: revoking.tier_name ?? revoking.name ?? "" })}
          cancelLabel={t("common.back")}
          confirmLabel={t("grants.revoke")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await revoke.mutateAsync(revoking.id);
            toast.success(t("grants.revoked"));
            setRevoking(null);
          }}
          onConfirmError={showError}
        />
      )}
    </Section>
  );
}

type Sheet = "enroll" | "adjust" | "pin" | "unenroll" | null;

/*
 * ==========================================
 * CUSTOMER → LOYALTY TAB (LOY §3)
 * ==========================================
 *
 * Points, tier, history, lots and manual
 * changes (over the cap they wait for the
 * owner). A waiter (loy.view only) sees the
 * tier, not the balance (§0).
 */
export function CustomerLoyaltyTab({
  customerId,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/loyalty");
  const showError = useLoyErrorToast();
  const canRedeem = useCan(LOY.redeem);
  const canAdjust = useCan(LOY.adjust);
  const canGrant = useCan(LOY.tierGrant);
  const query = useCustomerLoyalty(customerId);
  const clearPin = useClearPin();
  const recompute = useRecomputeCustomer();
  const unenroll = useUnenroll();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [confirm, setConfirm] = useState<"clearPin" | "recompute" | null>(null);
  const [downloading, setDownloading] = useState(false);
  const summary = query.data && !query.isPlaceholderData ? query.data : undefined;

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!summary) return <Skeleton className="h-40 w-full" />;

  const full = isFullSummary(summary as unknown as Record<string, unknown>);
  const editable = !locked && summary.enrolled;

  if (!summary.enrolled) {
    return (
      <div className="space-y-4">
        <InfoBanner
          tone="neutral"
          title={t("member.notEnrolled")}
          description={t("member.notEnrolledHint")}
          action={canRedeem && !locked ? <Button size="sm" onClick={() => setSheet("enroll")}>{t("member.enroll")}</Button> : undefined}
        />
        {sheet === "enroll" && <EnrollSheet customerId={customerId} onClose={() => setSheet(null)} />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {locked && <InfoBanner tone="neutral" title={t("member.locked")} />}
      {summary.blocked && <InfoBanner tone="danger" title={t("member.blocked")} />}

      {editable && (canAdjust || canRedeem || full) && (
        <div className="flex flex-wrap gap-2">
          {canAdjust && (
            <Button onClick={() => setSheet("adjust")}>
              <Scale aria-hidden="true" className="size-4" />
              {t("member.adjust")}
            </Button>
          )}
          {canRedeem && (
            <Button variant="outline" onClick={() => setSheet("pin")}>
              <KeyRound aria-hidden="true" className="size-4" />
              {summary.has_pin ? t("member.changePin") : t("member.setPin")}
            </Button>
          )}
          {canAdjust && summary.has_pin && (
            <Button variant="ghost" onClick={() => setConfirm("clearPin")}>
              {t("member.clearPin")}
            </Button>
          )}
          {canAdjust && (
            <Button variant="ghost" onClick={() => setConfirm("recompute")}>
              <RefreshCw aria-hidden="true" className="size-4" />
              {t("member.recompute")}
            </Button>
          )}
          <Button
            variant="ghost"
            disabled={downloading}
            onClick={() => {
              setDownloading(true);
              void downloadStatement(customerId, {})
                .catch(showError)
                .finally(() => setDownloading(false));
            }}
          >
            <Download aria-hidden="true" className="size-4" />
            {t("member.statement")}
          </Button>
          {canAdjust && (
            <Button variant="ghost" className="text-danger" onClick={() => setSheet("unenroll")}>
              <UserMinus aria-hidden="true" className="size-4" />
              {t("member.unenroll")}
            </Button>
          )}
        </div>
      )}

      {full ? <SummaryTiles summary={summary} /> : <InfoBanner tone="info" title={t("member.tierOnly")} />}
      <TierLine summary={summary} customerId={customerId} />
      {canAdjust && <PendingAdjustments customerId={customerId} />}
      {canRedeem && <TransactionsSection customerId={customerId} />}
      {canRedeem && <LotsSection customerId={customerId} canExtend={canAdjust && editable} />}
      <GrantsSection customerId={customerId} canGrant={canGrant && editable} />

      {sheet === "adjust" && <AdjustSheet customerId={customerId} onClose={() => setSheet(null)} />}
      {sheet === "pin" && <PinSheet customerId={customerId} hasPin={Boolean(summary.has_pin)} onClose={() => setSheet(null)} />}
      {sheet === "unenroll" && (
        <ReasonSheet
          title={t("member.unenrollTitle")}
          description={t("member.unenrollHint")}
          label={t("common.reason")}
          submitLabel={t("member.unenroll")}
          destructive
          onClose={() => setSheet(null)}
          onSubmit={async (reason) => {
            try {
              await unenroll.mutateAsync({ id: customerId, reason });
              toast.success(t("member.unenrolled"));
              setSheet(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setConfirm(null)}
          title={t(`member.confirm.${confirm}`)}
          description={t(`member.confirm.${confirm}Hint`)}
          cancelLabel={t("common.back")}
          confirmLabel={t(confirm === "clearPin" ? "member.clearPin" : "member.recompute")}
          confirmVariant={confirm === "clearPin" ? "destructive" : "primary"}
          onConfirm={async () => {
            if (confirm === "clearPin") {
              await clearPin.mutateAsync(customerId);
              toast.success(t("member.pinCleared"));
            } else {
              await recompute.mutateAsync({ id: customerId, fix: true });
              toast.success(t("member.recomputed"));
            }

            setConfirm(null);
          }}
          onConfirmError={showError}
        />
      )}
    </div>
  );
}
