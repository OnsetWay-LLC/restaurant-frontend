import {
  useState,
} from "react";

import {
  Landmark,
  Plus,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  formatDay,
} from "@onsetway/app-kit";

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
  FormField,
  Input,
  Select,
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
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useCreateSettlement,
  useSettlements,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  pageCount,
  SETTLEMENT_METHODS,
  SETTLEMENT_TONE,
  settlementBody,
  settlementProblems,
  varianceTone,
  type SettlementValues,
} from "./pos-logic";

import {
  BranchSelect,
} from "./pos-ui";

const STATUSES = ["draft", "matched", "partially_matched", "disputed"] as const;

function SettlementSheet({
  branchId,
  onClose,
}: {
  branchId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const navigate = useNavigate();
  const showError = usePosErrorToast();
  const create = useCreateSettlement();
  const idempotency = useIdempotencyKey();
  const [values, setValues] = useState<SettlementValues>({ method: "card", start: "", end: "", settled: "", fee: "", tolerance: "", reference: "", notes: "" });
  const [tried, setTried] = useState(false);
  const problems = settlementProblems(values);
  const set = (patch: Partial<SettlementValues>) => setValues({ ...values, ...patch });
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("settlements.add")}
      description={t("settlements.addHint")}
      submitLabel={t("settlements.create")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.start || values.end || values.settled || values.reference || values.notes)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const made = await create.mutateAsync({ body: settlementBody(branchId, values), key: idempotency.key });

          toast.success(t("settlements.created"));
          onClose();
          if (made?.id) navigate(`/pos/settlements/${made.id}`);
        } catch (failure) {
          showError(failure);
          if (!shouldKeepIdempotencyKey(failure)) idempotency.renew();
        }
      }}
    >
      <FormField id="settle-method" label={t("settlements.method")} description={t("settlements.methodHint")}>
        <Select aria-label={t("settlements.method")} dir={i18n.dir()} value={values.method} onValueChange={(value) => set({ method: value as SettlementValues["method"] })} options={SETTLEMENT_METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="settle-start" label={t("common.from")} required error={error("range")}>
          <Input id="settle-start" type="date" dir="ltr" value={values.start} onChange={(event) => set({ start: event.target.value })} />
        </FormField>
        <FormField id="settle-end" label={t("common.to")} required>
          <Input id="settle-end" type="date" dir="ltr" value={values.end} onChange={(event) => set({ end: event.target.value })} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="settle-amount" label={t("settlements.settled")} description={t("settlements.settledLater")} error={error("settled")}>
          <Input id="settle-amount" inputMode="decimal" dir="ltr" value={values.settled} onChange={(event) => set({ settled: event.target.value })} />
        </FormField>
        <FormField id="settle-fee" label={t("settlements.fee")} description={t("settlements.feeHint")} error={error("fee")}>
          <Input id="settle-fee" inputMode="decimal" dir="ltr" value={values.fee} onChange={(event) => set({ fee: event.target.value })} />
        </FormField>
        <FormField id="settle-tolerance" label={t("settlements.tolerance")} description={t("settlements.toleranceHint")} error={error("tolerance")}>
          <Input id="settle-tolerance" inputMode="decimal" dir="ltr" placeholder="0.5" value={values.tolerance} onChange={(event) => set({ tolerance: event.target.value })} />
        </FormField>
      </div>
      <FormField id="settle-ref" label={t("settlements.reference")} description={t("settlements.referenceHint")} error={error("reference")}>
        <Input id="settle-ref" dir="ltr" maxLength={100} autoComplete="off" value={values.reference} onChange={(event) => set({ reference: event.target.value })} />
      </FormField>
      <FormField id="settle-notes" label={t("tipDist.notes")} error={error("notes")}>
        <Textarea id="settle-notes" rows={2} maxLength={500} value={values.notes} onChange={(event) => set({ notes: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * CARD & WALLET SETTLEMENTS — /pos/settlements
 * (W3 §8)
 * ==========================================
 *
 * What the bank actually paid in for card,
 * wallet or transfer sales of a period, against
 * what the POS took. A difference beyond the
 * tolerance (after fees) is a dispute.
 */
export function SettlementsPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const canCreate = useCan(POS.settlementUpdate);
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("all");
  const [method, setMethod] = useState("all");
  const [page, setPage] = useState(1);
  const query = useSettlements({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, payment_method: method === "all" ? undefined : method, page, limit: 50 });
  const [creating, setCreating] = useState(false);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("settlements.title")}
        description={t("settlements.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button disabled={!branchId} onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("settlements.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
            <div className="w-full sm:max-w-[12rem]">
              <Select aria-label={t("settlements.method")} dir={i18n.dir()} value={method} onValueChange={(value) => { setMethod(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...SETTLEMENT_METHODS.map((value) => ({ value, label: t(`methods.${value}`) }))]} />
            </div>
            <div className="w-full sm:max-w-[12rem]">
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...STATUSES.map((value) => ({ value, label: t(`settlements.statuses.${value}`) }))]} />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all" || method !== "all"}
        onClearFilters={() => { setStatus("all"); setMethod("all"); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <Landmark aria-hidden="true" className="size-6" />, title: t("settlements.empty"), description: t("settlements.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 50), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("settlements.batch")}</TableHead>
                <TableHead>{t("settlements.expected")}</TableHead>
                <TableHead>{t("settlements.settled")}</TableHead>
                <TableHead>{t("settlements.variance")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/pos/settlements/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                      {t(`methods.${row.payment_method}`)}
                    </Link>
                    <p className="type-caption text-fg-secondary">{t("tipDist.range", { from: formatDay(row.period_start, language), to: formatDay(row.period_end, language) })}</p>
                  </TableCell>
                  <TableCell className="tabular-nums">{format(row.expected_amount)}</TableCell>
                  <TableCell className="tabular-nums">{row.settled_amount === null ? "—" : format(row.settled_amount)}</TableCell>
                  <TableCell className={`tabular-nums ${varianceTone(row.variance_amount) === "danger" ? "text-danger" : varianceTone(row.variance_amount) === "warning" ? "text-warning" : ""}`}>
                    {row.variance_amount === null ? "—" : format(row.variance_amount, { signed: true })}
                  </TableCell>
                  <TableCell><Badge variant={SETTLEMENT_TONE[row.status] ?? "neutral"}>{t(`settlements.statuses.${row.status}`)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <SettlementSheet branchId={branchId} onClose={() => setCreating(false)} />}
    </>
  );
}
