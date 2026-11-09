import {
  useState,
} from "react";

import {
  Calculator,
  Landmark,
  Link2,
  Scale,
  SearchCheck,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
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
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  POS,
  useMatchPayment,
  useSetSettled,
  useSettlement,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  SETTLEMENT_TONE,
  settledBody,
  settledProblems,
  varianceTone,
  type SettledValues,
} from "./pos-logic";

import type {
  Settlement,
  SettlementPayment,
} from "./pos-types";

import {
  Fact,
} from "./pos-ui";

function SettledSheet({
  settlement,
  onClose,
}: {
  settlement: Settlement;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const save = useSetSettled();
  const plain = (value: string | null) => (value === null || value === undefined ? "" : String(Number(value)));
  const [values, setValues] = useState<SettledValues>({ settled: plain(settlement.settled_amount), fee: plain(settlement.fee_amount), reference: settlement.bank_reference ?? "", notes: settlement.notes ?? "" });
  const [tried, setTried] = useState(false);
  const problems = settledProblems(values);
  const set = (patch: Partial<SettledValues>) => setValues({ ...values, ...patch });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("settlements.setSettled")}
      description={t("settlements.setSettledHint", { expected: format(settlement.expected_amount) })}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={values.settled !== plain(settlement.settled_amount) || values.fee !== plain(settlement.fee_amount) || values.reference !== (settlement.bank_reference ?? "") || values.notes !== (settlement.notes ?? "")}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({ id: settlement.id, body: settledBody(values) });
          toast.success(t("settlements.settledSaved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="settled-amount" label={t("settlements.settled")} description={t("settlements.settledHint")} required error={tried && problems.settled ? t(problems.settled) : undefined}>
        <Input id="settled-amount" inputMode="decimal" dir="ltr" value={values.settled} onChange={(event) => set({ settled: event.target.value })} />
      </FormField>
      <FormField id="settled-fee" label={t("settlements.fee")} description={t("settlements.feeHint")} error={tried && problems.fee ? t(problems.fee) : undefined}>
        <Input id="settled-fee" inputMode="decimal" dir="ltr" value={values.fee} onChange={(event) => set({ fee: event.target.value })} />
      </FormField>
      <FormField id="settled-ref" label={t("settlements.reference")} description={t("settlements.referenceHint")} error={tried && problems.reference ? t(problems.reference) : undefined}>
        <Input id="settled-ref" dir="ltr" maxLength={100} autoComplete="off" value={values.reference} onChange={(event) => set({ reference: event.target.value })} />
      </FormField>
      <FormField id="settled-notes" label={t("tipDist.notes")} error={tried && problems.notes ? t(problems.notes) : undefined}>
        <Textarea id="settled-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

function MatchSheet({
  settlementId,
  payment,
  onClose,
}: {
  settlementId: string;
  payment: SettlementPayment;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const match = useMatchPayment();
  const [reference, setReference] = useState("");
  const [tried, setTried] = useState(false);
  const problem = !reference.trim() ? "errors.bankReference" : reference.length > 100 ? "errors.referenceLong" : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("settlements.matchTitle", { amount: format(payment.amount ?? "0") })}
      description={t("settlements.matchHint")}
      submitLabel={t("settlements.match")}
      isSubmitting={match.isPending}
      isDirty={Boolean(reference)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await match.mutateAsync({ id: settlementId, body: { pos_payment_id: payment.pos_payment_id ?? payment.id ?? "", bank_reference: reference.trim() } });
          toast.success(t("settlements.matched"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="match-ref" label={t("settlements.bankLine")} description={t("settlements.bankLineHint")} required error={tried && problem ? t(problem) : undefined}>
        <Input id="match-ref" dir="ltr" maxLength={100} autoComplete="off" value={reference} onChange={(event) => setReference(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * SETTLEMENT — /pos/settlements/:id (W3 §8)
 * ==========================================
 *
 * Expected against settled, the fee and what's
 * left unexplained; then each POS payment ticked
 * off against its line on the bank statement.
 */
export function SettlementDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const canUpdate = useCan(POS.settlementUpdate);
  const query = useSettlement(id);
  const row = query.data;
  const [settling, setSettling] = useState(false);
  const [matching, setMatching] = useState<SettlementPayment | null>(null);
  const unmatched = row?.unmatched_payments ?? [];
  const matches = row?.matches ?? [];
  const tone = (value: string | null) => {
    const kind = varianceTone(value);

    return kind === "neutral" ? "neutral" : kind;
  };
  const paidAt = (payment: SettlementPayment) => payment.paid_at ?? payment.created_at ?? null;

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/pos/settlements", label: t("settlements.back") }}
        tabsLabel={t("settlements.tabs")}
        header={{
          title: row ? t("settlements.titleOf", { method: t(`methods.${row.payment_method}`) }) : "",
          subtitle: row ? t("tipDist.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) }) : undefined,
          status: row ? <Badge variant={SETTLEMENT_TONE[row.status] ?? "neutral"}>{t(`settlements.statuses.${row.status}`)}</Badge> : undefined,
          actions: row && canUpdate ? (
            <Button onClick={() => setSettling(true)}>
              <Landmark aria-hidden="true" className="size-4" />
              {row.settled_amount === null ? t("settlements.setSettled") : t("settlements.editSettled")}
            </Button>
          ) : undefined,
        }}
        notices={
          <>
            {row?.status === "draft" && <InfoBanner tone="info" title={t("settlements.draftTitle")} description={t("settlements.draftHint")} />}
            {row?.status === "disputed" && <InfoBanner tone="danger" title={t("settlements.disputedTitle")} description={t("settlements.disputedHint", { amount: format(row.unexplained_amount ?? "0", { signed: true }), tolerance: format(row.tolerance_amount ?? "0.5") })} />}
          </>
        }
        tabs={[
          {
            value: "summary",
            label: t("settlements.summary"),
            content: row && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <StatTile icon={<Calculator aria-hidden="true" className="size-5" />} label={t("settlements.expected")} value={format(row.expected_amount)} />
                  <StatTile icon={<Landmark aria-hidden="true" className="size-5" />} label={t("settlements.settled")} value={row.settled_amount === null ? "—" : format(row.settled_amount)} />
                  <StatTile icon={<Scale aria-hidden="true" className="size-5" />} label={t("settlements.variance")} value={row.variance_amount === null ? "—" : format(row.variance_amount, { signed: true })} tone={tone(row.variance_amount)} />
                  <StatTile icon={<SearchCheck aria-hidden="true" className="size-5" />} label={t("settlements.unexplained")} value={row.unexplained_amount === null ? "—" : format(row.unexplained_amount, { signed: true })} tone={tone(row.unexplained_amount)} />
                </div>
                <Card title={t("settlements.details")} description={t("settlements.formula")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("settlements.fee")} value={row.fee_amount === null ? "—" : format(row.fee_amount)} />
                    <Fact label={t("settlements.tolerance")} value={format(row.tolerance_amount ?? "0.5")} />
                    <Fact label={t("settlements.reference")} value={<bdi dir="ltr">{row.bank_reference || "—"}</bdi>} />
                    <Fact label={t("tipDist.notes")} value={<bdi>{row.notes || "—"}</bdi>} />
                  </dl>
                </Card>
              </div>
            ),
          },
          {
            value: "unmatched",
            label: t("settlements.unmatched"),
            count: unmatched.length,
            content: row && (
              unmatched.length === 0 ? (
                <p className="type-body-sm text-fg-secondary">{t("settlements.noUnmatched")}</p>
              ) : (
                <div className="overflow-x-auto rounded-card border border-border bg-surface">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("settlements.paidAt")}</TableHead>
                        <TableHead>{t("invoices.amount")}</TableHead>
                        <TableHead>{t("settlements.tip")}</TableHead>
                        <TableHead>{t("settlements.posReference")}</TableHead>
                        {canUpdate && <TableHead>{t("common.actions")}</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {unmatched.map((payment, index) => (
                        <TableRow key={payment.pos_payment_id ?? payment.id ?? index}>
                          <TableCell>{paidAt(payment) ? formatDateTime(paidAt(payment) ?? "", language) : "—"}</TableCell>
                          <TableCell className="tabular-nums font-semibold">{format(payment.amount ?? "0")}</TableCell>
                          <TableCell className="tabular-nums">{payment.tip_amount ? format(payment.tip_amount) : "—"}</TableCell>
                          <TableCell><bdi dir="ltr">{payment.reference || "—"}</bdi></TableCell>
                          {canUpdate && (
                            <TableCell>
                              <IconButton variant="ghost" aria-label={t("settlements.match")} icon={<Link2 />} onClick={() => setMatching(payment)} />
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )
            ),
          },
          {
            value: "matches",
            label: t("settlements.matches"),
            count: matches.length,
            content: row && (
              matches.length === 0 ? (
                <p className="type-body-sm text-fg-secondary">{t("settlements.noMatches")}</p>
              ) : (
                <div className="overflow-x-auto rounded-card border border-border bg-surface">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("settlements.bankLine")}</TableHead>
                        <TableHead>{t("invoices.amount")}</TableHead>
                        <TableHead>{t("settlements.matchedAt")}</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {matches.map((match, index) => (
                        <TableRow key={match.id ?? `${match.pos_payment_id}-${index}`}>
                          <TableCell><bdi dir="ltr" className="font-medium text-fg">{match.bank_reference}</bdi></TableCell>
                          <TableCell className="tabular-nums">{match.amount ? format(match.amount) : "—"}</TableCell>
                          <TableCell>{match.matched_at ? formatDateTime(match.matched_at, language) : "—"}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )
            ),
          },
        ]}
      />

      {settling && row && <SettledSheet settlement={row} onClose={() => setSettling(false)} />}
      {matching && row && <MatchSheet settlementId={row.id} payment={matching} onClose={() => setMatching(null)} />}
    </>
  );
}
