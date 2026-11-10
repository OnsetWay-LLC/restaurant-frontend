import {
  useState,
} from "react";

import {
  ArrowDownLeft,
  ArrowUpRight,
  Crown,
  Plus,
  Scale,
  Wallet,
} from "lucide-react";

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
  FormField,
  InfoBanner,
  Input,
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
  useBranchContext,
} from "../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../lib/idempotency";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section,
} from "../menu/menu-ui";

import {
  useTerminals,
} from "../pos/pos-common";

import {
  Fact,
} from "../pos/pos-ui";

import {
  CRM,
  useAdjust,
  useBranchName,
  useTopup,
  useVipHistory,
  useVipOverride,
  useVipStatus,
  useVipTiers,
  useWallet,
  useWalletTx,
  type Customer,
  type VipHistoryRow,
  type Wallet as WalletData,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  adjustBody,
  adjustProblems,
  lengthProblem,
  topupBody,
  topupProblems,
  walletDecimals,
  TOPUP_METHODS,
  txDirection,
  type AdjustValues,
  type TopupMethod,
  type TopupValues,
} from "./crm-logic";

import {
  BranchField,
  EmptyLine,
  TablePager,
  TableScroll,
} from "./crm-ui";

interface TabProps {
  customer: Customer;
  locked: boolean;
}

/*
 * ------------------------------------------
 * VIP (§9): the tier now, a manual change with
 * a reason, and the history.
 * ------------------------------------------
 */
function OverrideSheet({
  customer,
  currentTierId,
  onClose,
}: {
  customer: Customer;
  currentTierId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const tiers = useVipTiers();
  const override = useVipOverride();
  const [tier, setTier] = useState(currentTierId ?? "none");
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const reasonProblem = lengthProblem(reason, 1, 500);
  const same = (tier === "none" ? null : tier) === currentTierId;
  const active = (tiers.data ?? []).filter((row) => row.is_active).sort((a, b) => a.priority - b.priority);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("vip.overrideTitle")}
      description={t("vip.overrideHint")}
      submitLabel={t("common.save")}
      submitDisabled={same}
      isSubmitting={override.isPending}
      isDirty={!same || Boolean(reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (reasonProblem || same) return;

        try {
          await override.mutateAsync({ id: customer.id, tierId: tier === "none" ? null : tier, reason: reason.trim() });
          toast.success(t("vip.overridden"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="crm-vip-tier" label={t("vip.tier")}>
        <Select
          aria-label={t("vip.tier")}
          dir={i18n.dir()}
          value={tier}
          onValueChange={setTier}
          options={[{ value: "none", label: t("vip.removeVip") }, ...active.map((row) => ({ value: row.id, label: row.name }))]}
        />
      </FormField>
      <FormField id="crm-vip-reason" label={t("vip.reason")} required error={tried && reasonProblem ? t(reasonProblem) : undefined}>
        <Textarea id="crm-vip-reason" rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

const HISTORY_LIMIT = 20;

function historyTo(row: VipHistoryRow, none: string) {
  return row.to_tier_name ?? row.tier_name ?? none;
}

export function VipTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const language = i18n.resolvedLanguage ?? "en";
  const canOverride = useCan(CRM.vipOverride) && !locked;
  const status = useVipStatus(customer.id);
  const [page, setPage] = useState(1);
  const history = useVipHistory(customer.id, { page, limit: HISTORY_LIMIT });
  const [overriding, setOverriding] = useState(false);
  const vip = status.data ? status.data.vip : customer.vip;
  const rows = history.data?.items ?? [];

  return (
    <div className="space-y-4">
      <Section
        title={t("vip.current")}
        aside={canOverride ? <Button variant="outline" onClick={() => setOverriding(true)}>{t("vip.override")}</Button> : undefined}
      >
        {status.isError ? (
          <QueryErrorState error={status.error} onRetry={() => void status.refetch()} />
        ) : vip ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <Fact label={t("vip.tier")} value={<Badge variant="primary"><Crown aria-hidden="true" className="me-1 size-3.5" />{vip.tier_name}</Badge>} />
            <Fact label={t("vip.since")} value={vip.effective_from ? formatDate(vip.effective_from, language) : "—"} />
            <Fact label={t("vip.atRisk")} value={vip.at_risk_since ? formatDate(vip.at_risk_since, language) : t("vip.notAtRisk")} />
          </dl>
        ) : (
          <p className="type-body-sm text-fg-secondary">{t("vip.none")}</p>
        )}
        <p className="type-caption text-fg-secondary">{t("vip.autoHint")}</p>
      </Section>

      <Section title={t("vip.history")}>
        {!history.data ? (
          history.isError ? <QueryErrorState error={history.error} onRetry={() => void history.refetch()} /> : <Skeleton className="h-24 w-full" />
        ) : rows.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("vip.noHistory")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("vip.when")}</TableHead>
                  <TableHead>{t("vip.change")}</TableHead>
                  <TableHead>{t("vip.reason")}</TableHead>
                  <TableHead>{t("vip.by")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{row.created_at ?? row.effective_from ? <bdi>{formatDateTime(row.created_at ?? row.effective_from ?? "", language)}</bdi> : "—"}</TableCell>
                    <TableCell>
                      {row.from_tier_name !== undefined
                        ? t("vip.fromTo", { from: row.from_tier_name ?? t("vip.noTier"), to: historyTo(row, t("vip.noTier")) })
                        : historyTo(row, t("vip.noTier"))}
                    </TableCell>
                    <TableCell className="max-w-xs whitespace-normal">{row.reason ?? (row.source ?? row.change_type ? t(`vip.sources.${row.source ?? row.change_type}`, { defaultValue: t("vip.sources.auto") }) : "—")}</TableCell>
                    <TableCell>{row.changed_by_name ?? "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
        <TablePager page={page} total={history.data?.total ?? 0} limit={HISTORY_LIMIT} onPage={setPage} />
      </Section>

      {overriding && <OverrideSheet customer={customer} currentTierId={vip?.tier_id ?? null} onClose={() => setOverriding(false)} />}
    </div>
  );
}

/*
 * ------------------------------------------
 * Wallet (§10). Top-ups and adjustments carry an
 * Idempotency-Key kept across a retry after a
 * lost connection, renewed after a real answer.
 * ------------------------------------------
 */
function useKeyedSubmit() {
  const { key, renew } = useIdempotencyKey();

  return {
    key,
    settle: (error?: unknown) => {
      if (!error || !shouldKeepIdempotencyKey(error)) renew();
    },
  };
}

function TopupSheet({
  customer,
  onClose,
}: {
  customer: Customer;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const { t: tPos } = useTranslation("restaurant/pos");
  const showError = useCrmErrorToast();
  const { selectedBranchId } = useBranchContext();
  const topup = useTopup();
  const decimals = walletDecimals(useWallet(customer.id).data?.currency_decimals);
  const keyed = useKeyedSubmit();
  const [values, setValues] = useState<TopupValues>({ amount: "", method: "cash", branch_id: selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : "", terminal_id: "", reference: "" });
  const [tried, setTried] = useState(false);
  const terminals = useTerminals({ branch_id: values.branch_id || undefined, status: "active", limit: 100 });
  const problems = topupProblems(values, decimals);
  const shown = (key: keyof TopupValues, options?: Record<string, unknown>) => (tried && problems[key] ? t(problems[key] ?? "", options) : undefined);
  const terminalRows = values.branch_id ? (terminals.data?.items ?? []).filter((row) => row.branch_id === values.branch_id && row.status === "active") : [];

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("wallet.topupTitle")}
      description={t("wallet.topupHint")}
      submitLabel={t("wallet.topup")}
      isSubmitting={topup.isPending}
      isDirty={Boolean(values.amount || values.reference)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await topup.mutateAsync({ id: customer.id, body: topupBody(values), key: keyed.key });
          keyed.settle();
          toast.success(t("wallet.toppedUp"));
          onClose();
        } catch (error) {
          keyed.settle(error);
          showError(error);
        }
      }}
    >
      <FormField id="crm-topup-amount" label={t("wallet.amount")} description={t("wallet.decimalsHint", { count: decimals })} required error={shown("amount", { count: decimals })}>
        <Input id="crm-topup-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} />
      </FormField>
      <FormField id="crm-topup-method" label={t("wallet.method")}>
        <SegmentedControl
          aria-label={t("wallet.method")}
          dir={i18n.dir()}
          value={values.method}
          onValueChange={(value) => setValues({ ...values, method: value as TopupMethod, terminal_id: "" })}
          options={TOPUP_METHODS.map((method) => ({ value: method, label: tPos(`methods.${method}`) }))}
        />
      </FormField>
      <FormField id="crm-topup-branch" label={t("common.branch")} description={t("wallet.branchHint")} required error={shown("branch_id")}>
        <BranchField id="crm-topup-branch" label={t("common.branch")} value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(branch_id) => setValues({ ...values, branch_id, terminal_id: "" })} />
      </FormField>
      {values.method === "cash" ? (
        <FormField id="crm-topup-terminal" label={t("wallet.terminal")} description={t("wallet.terminalHint")} required error={shown("terminal_id")}>
          <Select
            aria-label={t("wallet.terminal")}
            dir={i18n.dir()}
            value={values.terminal_id || undefined}
            isInvalid={Boolean(shown("terminal_id"))}
            disabled={!values.branch_id}
            placeholder={terminalRows.length ? t("wallet.chooseTerminal") : t("wallet.noTerminals")}
            onValueChange={(terminal_id) => setValues({ ...values, terminal_id })}
            options={terminalRows.map((row) => ({ value: row.id, label: row.name }))}
          />
        </FormField>
      ) : (
        <FormField id="crm-topup-reference" label={t("wallet.reference")} description={t("wallet.referenceHint")} error={shown("reference")}>
          <Input id="crm-topup-reference" dir="ltr" maxLength={100} value={values.reference} onChange={(event) => setValues({ ...values, reference: event.target.value })} />
        </FormField>
      )}
    </FormSheet>
  );
}

function AdjustSheet({
  customer,
  wallet,
  onClose,
}: {
  customer: Customer;
  wallet: WalletData;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/crm");
  const { format } = useMoney();
  const showError = useCrmErrorToast();
  const branchName = useBranchName();
  const adjust = useAdjust();
  const keyed = useKeyedSubmit();
  const [values, setValues] = useState<AdjustValues>({ amount: "", direction: "in", branch_id: "", reason: "" });
  const [tried, setTried] = useState(false);
  const share = wallet.funding_by_branch.find((row) => row.branch_id === values.branch_id)?.balance ?? null;
  const decimals = walletDecimals(wallet.currency_decimals);
  const problems = adjustProblems(values, wallet.balance, share, decimals);
  const shown = (key: keyof AdjustValues, options?: Record<string, unknown>) => (tried && problems[key] ? t(problems[key] ?? "", options) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("wallet.adjustTitle")}
      description={t("wallet.adjustHint")}
      submitLabel={t("wallet.adjust")}
      isSubmitting={adjust.isPending}
      isDirty={Boolean(values.amount || values.reason)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await adjust.mutateAsync({ id: customer.id, body: adjustBody(values), key: keyed.key });
          keyed.settle();
          toast.success(t("wallet.adjusted"));
          onClose();
        } catch (error) {
          keyed.settle(error);
          showError(error);
        }
      }}
    >
      <FormField id="crm-adjust-direction" label={t("wallet.direction")}>
        <SegmentedControl
          aria-label={t("wallet.direction")}
          dir={i18n.dir()}
          value={values.direction}
          onValueChange={(value) => setValues({ ...values, direction: value as "in" | "out" })}
          options={[{ value: "in", label: t("wallet.in") }, { value: "out", label: t("wallet.out") }]}
        />
      </FormField>
      <FormField id="crm-adjust-branch" label={t("common.branch")} required error={shown("branch_id")}>
        <BranchField id="crm-adjust-branch" label={t("common.branch")} value={values.branch_id} invalid={Boolean(shown("branch_id"))} onChange={(branch_id) => setValues({ ...values, branch_id })} />
      </FormField>
      {values.direction === "out" && values.branch_id && (
        <p className="type-caption text-fg-secondary">{t("wallet.branchShare", { branch: branchName(values.branch_id), amount: format(share ?? "0") })}</p>
      )}
      <FormField id="crm-adjust-amount" label={t("wallet.amount")} description={t("wallet.decimalsHint", { count: decimals })} required error={shown("amount", { count: decimals })}>
        <Input id="crm-adjust-amount" inputMode="decimal" dir="ltr" value={values.amount} onChange={(event) => setValues({ ...values, amount: event.target.value })} />
      </FormField>
      <FormField id="crm-adjust-reason" label={t("wallet.reason")} required error={shown("reason")}>
        <Textarea id="crm-adjust-reason" rows={3} maxLength={500} value={values.reason} onChange={(event) => setValues({ ...values, reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

const TX_LIMIT = 25;

export function WalletTab({
  customer,
  locked,
}: TabProps) {
  const { t } = useTranslation("restaurant/crm");
  const { t: tPos } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const language = i18n.resolvedLanguage ?? "en";
  const branchName = useBranchName();
  const canTopup = useCan(CRM.walletTopup) && !locked;
  const canAdjust = useCan(CRM.walletAdjust) && !locked;
  const wallet = useWallet(customer.id);
  const [page, setPage] = useState(1);
  const tx = useWalletTx(customer.id, { page, limit: TX_LIMIT });
  const [sheet, setSheet] = useState<"topup" | "adjust" | null>(null);
  const rows = tx.data?.items ?? [];

  if (wallet.isError) return <QueryErrorState error={wallet.error} onRetry={() => void wallet.refetch()} />;
  if (!wallet.data || wallet.isPlaceholderData) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4">
      {locked && <InfoBanner tone="neutral" title={t("wallet.locked")} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={<Wallet aria-hidden="true" className="size-5" />} label={t("wallet.balance")} value={format(wallet.data.balance)} tone={Number(wallet.data.balance) > 0 ? "success" : "neutral"} />
        <div className="flex flex-wrap items-center gap-2 sm:col-span-2 sm:justify-end">
          {canTopup && (
            <Button onClick={() => setSheet("topup")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("wallet.topup")}
            </Button>
          )}
          {canAdjust && (
            <Button variant="outline" onClick={() => setSheet("adjust")}>
              <Scale aria-hidden="true" className="size-4" />
              {t("wallet.adjust")}
            </Button>
          )}
        </div>
      </div>

      <Section title={t("wallet.byBranch")} description={t("wallet.byBranchHint")}>
        {wallet.data.funding_by_branch.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("wallet.noFunding")}</p>
        ) : (
          <ul className="divide-y divide-border">
            {wallet.data.funding_by_branch.map((row) => (
              <li key={row.branch_id} className="flex items-center justify-between gap-3 py-2 type-body-sm">
                <bdi className="text-fg">{row.branch_name || branchName(row.branch_id)}</bdi>
                <span className="font-semibold tabular-nums text-fg">{format(row.balance)}</span>
              </li>
            ))}
          </ul>
        )}
        {wallet.data.updated_at && <p className="type-caption text-fg-secondary">{t("wallet.updatedAt", { date: formatDateTime(wallet.data.updated_at, language) })}</p>}
      </Section>

      <Section title={t("wallet.transactions")} description={t("wallet.transactionsHint")}>
        {!tx.data ? (
          tx.isError ? <QueryErrorState error={tx.error} onRetry={() => void tx.refetch()} /> : <Skeleton className="h-24 w-full" />
        ) : rows.length === 0 ? (
          <EmptyLine>{t("wallet.noTransactions")}</EmptyLine>
        ) : (
          <TableScroll>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("wallet.when")}</TableHead>
                  <TableHead>{t("wallet.type")}</TableHead>
                  <TableHead className="text-end">{t("wallet.amount")}</TableHead>
                  <TableHead className="text-end">{t("wallet.balanceAfter")}</TableHead>
                  <TableHead>{t("common.branch")}</TableHead>
                  <TableHead>{t("wallet.details")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((row) => {
                  const out = txDirection(row.tx_type, row.amount) === "out";
                  const abs = row.amount.replace(/^-/, "");

                  return (
                    <TableRow key={row.id}>
                      <TableCell><bdi>{formatDateTime(row.created_at, language)}</bdi></TableCell>
                      <TableCell>
                        <span className="inline-flex items-center gap-1.5">
                          {out ? <ArrowUpRight aria-hidden="true" className="size-4 text-danger" /> : <ArrowDownLeft aria-hidden="true" className="size-4 text-success" />}
                          {t(`txTypes.${row.tx_type}`, { defaultValue: t("txTypes.other") })}
                        </span>
                      </TableCell>
                      <TableCell className={`text-end tabular-nums ${out ? "text-danger" : "text-success"}`}>
                        <bdi dir="ltr">{`${out ? "−" : "+"}${format(abs)}`}</bdi>
                      </TableCell>
                      <TableCell className="text-end tabular-nums">{format(row.balance_after)}</TableCell>
                      <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                      <TableCell className="max-w-xs whitespace-normal">
                        <span className="block type-body-sm text-fg">
                          {[row.method ? tPos(`methods.${row.method}`, { defaultValue: row.method }) : null, row.reference ?? row.reason ?? null].filter(Boolean).join(" · ") || "—"}
                        </span>
                        {row.created_by_name && <span className="block type-caption text-fg-secondary">{row.created_by_name}</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableScroll>
        )}
        <TablePager page={page} total={tx.data?.total ?? 0} limit={TX_LIMIT} onPage={setPage} />
      </Section>

      {sheet === "topup" && <TopupSheet customer={customer} onClose={() => setSheet(null)} />}
      {sheet === "adjust" && <AdjustSheet customer={customer} wallet={wallet.data} onClose={() => setSheet(null)} />}
    </div>
  );
}
