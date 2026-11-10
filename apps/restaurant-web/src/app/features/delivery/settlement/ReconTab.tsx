import {
  useState,
} from "react";

import {
  ArrowUpCircle,
  CheckCircle2,
  GitCompareArrows,
  Scale,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ChoiceChip,
  FormField,
  RowActionsMenu,
  Select,
  StatTile,
  StatusBadge,
  type RowActionItem,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../../lib/money";

import {
  Pager,
} from "../../../templates/Pager";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useDlvRead,
  useDlvSend,
} from "./settlement.api";

import {
  DIFF_TYPES,
  RECON_STATUSES,
  RESOLUTIONS,
  listOf,
  mapReconItem,
  reconOpen,
  reconSummaryRows,
  totalOf,
  type ReconItem,
} from "./settlement-logic";

import {
  useDiffLabel,
} from "./settlement-hooks";

import {
  Loaded,
  ReasonDialog,
} from "./settlement-ui";

/*
 * ==========================================
 * RECONCILIATION (D1 §6)
 * ==========================================
 *
 * Every difference between the platform's
 * statement and our orders, by type
 * (commission, missing on either side,
 * amount, tax, promo, cancel after delivery).
 * Resolve with a reason, or escalate.
 */
const PAGE_SIZE = 20;

const STATUS_TONE: Record<string, StatusBadgeStatus> = {
  open: "warning",
  escalated: "error",
  resolved: "success",
};

export function ReconTab() {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const diffLabel = useDiffLabel();
  const canManage = useCan(DLV_OPS.reconManage);
  const [type, setType] = useState("");
  const [status, setStatus] = useState("open");
  const [page, setPage] = useState(1);
  const [pending, setPending] = useState<{ kind: "resolve" | "escalate"; item: ReconItem } | null>(null);
  const [resolution, setResolution] = useState<string>(RESOLUTIONS[0]);
  const summary = useDlvRead("recon/summary");
  const query = useDlvRead("recon/items", { type, status, page, limit: PAGE_SIZE }, { paged: true });
  const send = useDlvSend();
  const rows = listOf(query.data).map(mapReconItem);
  const pageCount = Math.max(1, Math.ceil(totalOf(query.data, rows.length) / PAGE_SIZE));
  const tiles = reconSummaryRows(summary.data);

  const menu = (item: ReconItem): RowActionItem[] =>
    canManage && reconOpen(item)
      ? [
          { id: "resolve", label: t("settlement.recon.resolve"), icon: <CheckCircle2 />, onSelect: () => setPending({ kind: "resolve", item }) },
          ...(item.status !== "escalated" ? [{ id: "escalate", label: t("settlement.recon.escalate"), icon: <ArrowUpCircle />, onSelect: () => setPending({ kind: "escalate", item }) }] : []),
        ]
      : [];

  return (
    <div className="space-y-4">
      {tiles.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tiles.map((tile) => (
            <StatTile
              key={tile.type}
              icon={<Scale className="size-4" />}
              label={diffLabel(tile.type)}
              value={t("settlement.recon.tile", { count: tile.count, amount: money.format(tile.amount) })}
              tone={tile.count ? "warning" : "neutral"}
            />
          ))}
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <FormField id="recon-type" label={t("settlement.recon.type")} className="gap-1 sm:w-64">
          <Select
            aria-label={t("settlement.recon.type")}
            dir={i18n.dir()}
            value={type || "all"}
            onValueChange={(value) => { setType(value === "all" ? "" : value); setPage(1); }}
            options={[{ value: "all", label: t("settlement.recon.allTypes") }, ...DIFF_TYPES.map((value) => ({ value, label: diffLabel(value) }))]}
          />
        </FormField>
        <div role="group" aria-label={t("settlement.recon.status")} className="flex flex-wrap gap-2">
          {RECON_STATUSES.map((value) => (
            <ChoiceChip key={value} selected={status === value} onClick={() => { setStatus(status === value ? "" : value); setPage(1); }}>{t(`settlement.recon.statuses.${value}`)}</ChoiceChip>
          ))}
        </div>
      </div>

      <Loaded query={query} isEmpty={rows.length === 0} empty={{ icon: <GitCompareArrows className="size-6" />, title: t("settlement.recon.empty") }}>
        <ul className={`divide-y divide-border rounded-card border border-border bg-surface ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          {rows.map((item) => {
            const items = menu(item);

            return (
              <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0 space-y-1">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-fg">{diffLabel(item.type)}</span>
                    <StatusBadge status={STATUS_TONE[item.status] ?? "inactive"}>{t(`settlement.recon.statuses.${item.status}`, { defaultValue: t("settlement.otherStatus") })}</StatusBadge>
                  </p>
                  <p className="type-caption text-fg-muted">
                    {[item.providerName, item.orderRef, item.statementRef].filter(Boolean).join(" · ") || "—"}
                  </p>
                  <p className="type-caption text-fg-secondary">
                    {t("settlement.recon.expected")}: <bdi>{money.format(item.expected)}</bdi> · {t("settlement.recon.actual")}: <bdi>{money.format(item.actual)}</bdi> ·{" "}
                    <span className="font-semibold text-fg">{t("settlement.recon.difference")}: <bdi>{money.format(item.difference, { signed: true })}</bdi></span>
                  </p>
                  {item.note && <p className="type-caption text-fg-secondary">«{item.note}»</p>}
                </div>
                {items.length > 0 && <RowActionsMenu label={t("settlement.recon.actionsFor", { type: diffLabel(item.type) })} dir={i18n.dir()} items={items} />}
              </li>
            );
          })}
        </ul>
      </Loaded>
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />

      {pending?.kind === "resolve" && (
        <ReasonDialog
          title={t("settlement.recon.resolveTitle", { type: diffLabel(pending.item.type) })}
          description={t("settlement.recon.resolveHint")}
          confirmLabel={t("settlement.recon.resolve")}
          doneLabel={t("settlement.recon.resolved")}
          onClose={() => setPending(null)}
          onConfirm={(note) => send.mutateAsync({ path: `recon/items/${pending.item.id}/actions/resolve`, body: { resolution, note } })}
        >
          <FormField id="recon-resolution" label={t("settlement.recon.resolution")} required>
            <Select
              aria-label={t("settlement.recon.resolution")}
              dir={i18n.dir()}
              value={resolution}
              onValueChange={setResolution}
              options={RESOLUTIONS.map((value) => ({ value, label: t(`settlement.recon.resolutions.${value}`) }))}
            />
          </FormField>
        </ReasonDialog>
      )}
      {pending?.kind === "escalate" && (
        <ReasonDialog
          title={t("settlement.recon.escalateTitle")}
          description={t("settlement.recon.escalateHint")}
          confirmLabel={t("settlement.recon.escalate")}
          reasonRequired={false}
          doneLabel={t("settlement.recon.escalated")}
          onClose={() => setPending(null)}
          onConfirm={(note) => send.mutateAsync({ path: `recon/items/${pending.item.id}/actions/escalate`, body: note ? { note } : {} })}
        />
      )}
    </div>
  );
}
