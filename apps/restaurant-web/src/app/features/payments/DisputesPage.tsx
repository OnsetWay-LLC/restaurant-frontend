import {
  useState,
} from "react";

import {
  Pencil,
  ShieldAlert,
} from "lucide-react";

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
  IconButton,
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
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  PAY,
  useDisputeNote,
  useDisputes,
} from "./payments-api";

import {
  DISPUTE_STATUSES,
  cardLabel,
  disputeTone,
  formatAmount,
  pageCount,
} from "./payments.logic";

import type {
  PaymentDispute,
} from "./payments-types";

import {
  FilterBox,
  TableLink,
  TextSheet,
  ToneBadge,
} from "./payments-ui";

const LIMIT = 50;

/*
 * ==========================================
 * CARD DISPUTES — /payments/disputes (N1_PAY §5)
 * ==========================================
 *
 * Chargebacks the provider reported; the team
 * keeps a note on each.
 */
export function DisputesPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(PAY.disputeManage);
  const canOpenPayment = useCan(PAY.intentView);
  const save = useDisputeNote();
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<PaymentDispute | null>(null);
  const query = useDisputes({ status: status || undefined, limit: LIMIT, offset: (page - 1) * LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("disputes.title")}
        description={t("disputes.description")}
        total={query.data?.total}
        filters={
          <FilterBox wide>
            <Select
              aria-label={t("common.status")}
              dir={i18n.dir()}
              value={status || "all"}
              onValueChange={(value) => {
                setStatus(value === "all" ? "" : value);
                setPage(1);
              }}
              options={[{ value: "all", label: t("common.allStatuses") }, ...DISPUTE_STATUSES.map((value) => ({ value, label: t(`disputes.statuses.${value}`) }))]}
            />
          </FilterBox>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(status)}
        onClearFilters={() => setStatus("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <ShieldAlert aria-hidden="true" className="size-6" />, title: t("disputes.empty"), description: t("disputes.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.amount")}</TableHead>
                <TableHead>{t("common.reason")}</TableHead>
                <TableHead>{t("disputes.dueBy")}</TableHead>
                <TableHead>{t("common.note")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canManage && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const amount = <bdi className="tabular-nums">{formatAmount(row.amount, row.currency, language)}</bdi>;
                const card = cardLabel(row.card_brand, row.card_last4);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      {row.intent_id && canOpenPayment ? <TableLink to={`/payments/intents/${row.intent_id}`}>{amount}</TableLink> : <span className="font-semibold">{amount}</span>}
                      <p className="type-caption text-fg-secondary">
                        {card ? <bdi dir="ltr">{card}</bdi> : null}
                        {card && row.created_at ? " · " : null}
                        {row.created_at ? formatDateTime(row.created_at, language) : null}
                      </p>
                    </TableCell>
                    <TableCell>{row.reason ? t(`disputes.reasons.${row.reason}`, { defaultValue: t("disputes.reasons.other") }) : "—"}</TableCell>
                    <TableCell>{row.evidence_due_by ? formatDay(row.evidence_due_by.slice(0, 10), language) : "—"}</TableCell>
                    <TableCell className="max-w-xs">{row.note ? <bdi className="line-clamp-2">{row.note}</bdi> : "—"}</TableCell>
                    <TableCell><ToneBadge tone={disputeTone(row.status)}>{t(`disputes.statuses.${row.status ?? "other"}`, { defaultValue: t("disputes.statuses.other") })}</ToneBadge></TableCell>
                    {canManage && (
                      <TableCell>
                        <IconButton variant="ghost" aria-label={t("disputes.editNote")} icon={<Pencil />} onClick={() => setEditing(row)} />
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {editing && (
        <TextSheet
          title={t("disputes.editNote")}
          description={t("disputes.noteHint")}
          label={t("common.note")}
          submitLabel={t("common.save")}
          initial={editing.note ?? ""}
          min={1}
          max={2000}
          onSubmit={async (note) => {
            await save.mutateAsync({ id: editing.id, note });
            toast.success(t("disputes.saved"));
          }}
          onClose={() => setEditing(null)}
        />
      )}
    </>
  );
}
