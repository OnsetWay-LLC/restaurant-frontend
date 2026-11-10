import {
  useState,
} from "react";

import {
  BookCheck,
  CheckCircle2,
  CircleDashed,
  Eye,
  Lock,
  RefreshCcwDot,
  Tags,
  Undo2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  RowActionsMenu,
  Sheet,
  SheetBody,
  SheetContent,
  StatusBadge,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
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
  checklistOf,
  cycleActions,
  listOf,
  mapCycle,
  reportOf,
  totalOf,
  type Cycle,
} from "./settlement-logic";

import {
  GenericTable,
  Loaded,
  Period,
  ProviderSelect,
  ReasonDialog,
  Totals,
} from "./settlement-ui";

import {
  useFieldLabel,
} from "./settlement-hooks";

/*
 * ==========================================
 * SETTLEMENT CYCLES (D1 §7)
 * ==========================================
 *
 * One period with one platform: preview what
 * will be posted, the three-way match
 * (orders · statement · bank), the closing
 * checklist. Post, reverse, classify what's
 * left over, close. A cycle can't close with
 * open differences or disputes.
 */
const PAGE_SIZE = 20;

const STATUS_TONE: Record<string, StatusBadgeStatus> = {
  open: "pending",
  ready: "info",
  posted: "warning",
  closed: "success",
  reversed: "inactive",
};

type Pending = { kind: "post" | "reverse" | "classify" | "close"; cycle: Cycle };

export function CyclesTab() {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const canPost = useCan(DLV_OPS.cyclePost);
  const canClose = useCan(DLV_OPS.cycleClose);
  const [providerId, setProviderId] = useState("");
  const [page, setPage] = useState(1);
  const [open, setOpen] = useState<Cycle | null>(null);
  const [pending, setPending] = useState<Pending | null>(null);
  const query = useDlvRead("cycles", { provider_id: providerId, page, limit: PAGE_SIZE }, { paged: true });
  const send = useDlvSend();
  const rows = listOf(query.data).map(mapCycle);
  const pageCount = Math.max(1, Math.ceil(totalOf(query.data, rows.length) / PAGE_SIZE));
  const statusLabel = (value: string) => t(`settlement.cycles.status.${value}`, { defaultValue: t("settlement.otherStatus") });

  const menu = (cycle: Cycle): RowActionItem[] => {
    const can = cycleActions(cycle, { post: canPost, close: canClose });

    return [
      { id: "view", label: t("settlement.cycles.view"), icon: <Eye />, onSelect: () => setOpen(cycle) },
      ...(can.post ? [{ id: "post", label: t("settlement.cycles.post"), icon: <BookCheck />, onSelect: () => setPending({ kind: "post", cycle }) }] : []),
      ...(can.classify ? [{ id: "classify", label: t("settlement.cycles.classify"), icon: <Tags />, onSelect: () => setPending({ kind: "classify", cycle }) }] : []),
      ...(can.close ? [{ id: "close", label: t("settlement.cycles.close"), icon: <Lock />, onSelect: () => setPending({ kind: "close", cycle }) }] : []),
      ...(can.reverse ? [{ id: "reverse", label: t("settlement.cycles.reverse"), icon: <Undo2 />, destructive: true, separatorBefore: true, onSelect: () => setPending({ kind: "reverse", cycle }) }] : []),
    ];
  };

  return (
    <div className="space-y-4">
      <ProviderSelect id="cyc-provider" value={providerId} allowAll onChange={(value) => { setProviderId(value); setPage(1); }} />

      <Loaded query={query} isEmpty={rows.length === 0} empty={{ icon: <RefreshCcwDot className="size-6" />, title: t("settlement.cycles.empty"), description: t("settlement.cycles.emptyHint") }}>
        <ul className={`divide-y divide-border rounded-card border border-border bg-surface ${query.isPlaceholderData ? "opacity-60" : ""}`}>
          {rows.map((cycle) => (
            <li key={cycle.id} className="flex items-start justify-between gap-3 px-4 py-3">
              <button type="button" className="min-w-0 space-y-1 text-start" onClick={() => setOpen(cycle)}>
                <p className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-fg">{cycle.providerName ?? "—"}</span>
                  {cycle.label && <bdi dir="ltr" className="font-mono type-caption text-fg-muted">{cycle.label}</bdi>}
                  <StatusBadge status={STATUS_TONE[cycle.status] ?? "inactive"}>{statusLabel(cycle.status)}</StatusBadge>
                </p>
                <p className="type-caption text-fg-muted"><Period from={cycle.periodFrom} to={cycle.periodTo} /></p>
                <p className="type-caption text-fg-secondary">
                  {t("settlement.cycles.expected")}: <bdi className="text-fg">{money.format(cycle.expected)}</bdi> · {t("settlement.cycles.received")}: <bdi className="text-fg">{money.format(cycle.received)}</bdi>
                  {cycle.residual && Number(cycle.residual) !== 0 && <> · <span className="font-semibold text-warning">{t("settlement.cycles.residual")}: <bdi>{money.format(cycle.residual, { signed: true })}</bdi></span></>}
                </p>
              </button>
              <RowActionsMenu label={t("settlement.cycles.actionsFor", { name: cycle.providerName ?? "" })} dir={i18n.dir()} items={menu(cycle)} />
            </li>
          ))}
        </ul>
      </Loaded>
      <Pager page={Math.min(page, pageCount)} pageCount={pageCount} onPageChange={setPage} />

      {open && <CycleSheet cycle={open} onClose={() => setOpen(null)} onAction={(kind) => setPending({ kind, cycle: open })} canPost={canPost} canClose={canClose} />}
      {pending && (
        <ReasonDialog
          title={t(`settlement.cycles.${pending.kind}Title`)}
          description={t(`settlement.cycles.${pending.kind}Hint`)}
          confirmLabel={t(`settlement.cycles.${pending.kind}`)}
          destructive={pending.kind === "reverse"}
          reasonRequired={pending.kind === "reverse" || pending.kind === "classify"}
          doneLabel={t(`settlement.cycles.${pending.kind}Done`)}
          onClose={() => setPending(null)}
          onConfirm={(reason) =>
            send.mutateAsync({ path: `cycles/${pending.cycle.id}/actions/${pending.kind === "classify" ? "classify-residual" : pending.kind}`, body: reason ? { reason } : {} })
          }
        />
      )}
    </div>
  );
}

function CycleSheet({
  cycle,
  onClose,
  onAction,
  canPost,
  canClose,
}: {
  cycle: Cycle;
  onClose: () => void;
  onAction: (kind: Pending["kind"]) => void;
  canPost: boolean;
  canClose: boolean;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const label = useFieldLabel();
  const [tab, setTab] = useState("preview");
  const preview = useDlvRead(tab === "preview" ? `cycles/${cycle.id}/preview` : null);
  const threeWay = useDlvRead(tab === "threeWay" ? `cycles/${cycle.id}/three-way` : null);
  const checklist = useDlvRead(`cycles/${cycle.id}/checklist`);
  const checks = checklistOf(checklist.data);
  const can = cycleActions(cycle, { post: canPost, close: canClose });
  const previewData = reportOf(preview.data);
  const threeWayData = reportOf(threeWay.data);

  return (
    <Sheet open onOpenChange={(value) => !value && onClose()}>
      <SheetContent size="lg" title={t("settlement.cycles.viewTitle", { name: cycle.providerName ?? "" })} description={<Period from={cycle.periodFrom} to={cycle.periodTo} />} closeLabel={t("common.close")}>
        <SheetBody>
          <div className="space-y-5">
            <section className="space-y-2">
              <h3 className="type-title-sm text-fg">{t("settlement.cycles.checklist")}</h3>
              <Loaded query={checklist} isEmpty={checks.length === 0} empty={{ title: t("settlement.cycles.noChecks") }}>
                <ul className="space-y-1.5">
                  {checks.map((check) => (
                    <li key={check.key} className="flex items-center gap-2 type-body-sm">
                      {check.ok ? <CheckCircle2 aria-hidden="true" className="size-4 text-success" /> : <CircleDashed aria-hidden="true" className="size-4 text-warning" />}
                      <span className="text-fg">{label(check.key)}</span>
                      {check.count !== null && check.count > 0 && <span className="type-caption text-fg-muted">({check.count})</span>}
                      <span className="sr-only">{check.ok ? t("settlement.yes") : t("settlement.no")}</span>
                    </li>
                  ))}
                </ul>
              </Loaded>
            </section>

            <Tabs dir={i18n.dir()} value={tab} onValueChange={setTab}>
              <TabsList aria-label={t("settlement.cycles.viewTitle", { name: cycle.providerName ?? "" })}>
                <TabsTrigger value="preview">{t("settlement.cycles.preview")}</TabsTrigger>
                <TabsTrigger value="threeWay">{t("settlement.cycles.threeWay")}</TabsTrigger>
              </TabsList>
              <TabsContent value="preview" className="space-y-4 pt-4">
                <Loaded query={preview} isEmpty={false} empty={{ title: "" }}>
                  <Totals pairs={previewData.totals} />
                  <GenericTable rows={previewData.rows} emptyLabel={t("settlement.noRows")} />
                </Loaded>
              </TabsContent>
              <TabsContent value="threeWay" className="space-y-4 pt-4">
                <p className="type-caption text-fg-muted">{t("settlement.cycles.threeWayHint")}</p>
                <Loaded query={threeWay} isEmpty={false} empty={{ title: "" }}>
                  <Totals pairs={threeWayData.totals} />
                  <GenericTable rows={threeWayData.rows} emptyLabel={t("settlement.noRows")} />
                </Loaded>
              </TabsContent>
            </Tabs>

            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              {can.post && <Button onClick={() => onAction("post")}><BookCheck className="size-4" />{t("settlement.cycles.post")}</Button>}
              {can.classify && <Button variant="outline" onClick={() => onAction("classify")}><Tags className="size-4" />{t("settlement.cycles.classify")}</Button>}
              {can.close && <Button variant="outline" onClick={() => onAction("close")}><Lock className="size-4" />{t("settlement.cycles.close")}</Button>}
              {can.reverse && <Button variant="destructive" onClick={() => onAction("reverse")}><Undo2 className="size-4" />{t("settlement.cycles.reverse")}</Button>}
            </div>
          </div>
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
