import {
  useMemo,
  useState,
} from "react";

import {
  CalendarClock,
  Car,
  Combine,
  Radio,
  ShoppingBag,
  Users,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ChoiceChip,
  ConfirmDialog,
  EmptyState,
  InfoBanner,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Skeleton,
  Stepper,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
  createOrder,
  mergeTables,
  setTableStatus,
  unmergeTable,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  useLiveFloor,
} from "./use-floor";

import {
  errorCode,
  errorData,
  showError,
} from "./pos-errors";

import {
  holdFromError,
  holdTime,
  readHold,
  type TableHold,
} from "./table-hold";

import {
  canMerge,
  tableTone,
} from "./pos-logic";

import type {
  CounterOrderType,
  FloorTable,
} from "./pos-types";
import {
  tableLabel,
} from "./table-label";

/*
 * ==========================================
 * FLOOR — tables, live (§3, §9)
 * ==========================================
 */
export function FloorView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const floor = useLiveFloor(pos.branchId);
  const [sectionId, setSectionId] = useState<string>("all");
  const [picked, setPicked] = useState<FloorTable | null>(null);
  const [merging, setMerging] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);

  const sections = useMemo(() => (floor.data?.sections ?? []).filter((row) => row.is_active).sort((a, b) => a.sort_order - b.sort_order), [floor.data]);
  const allTables = useMemo(() => sections.flatMap((row) => row.tables.filter((table) => table.is_active)), [sections]);
  const codeOf = (id: string | null) => allTables.find((table) => table.id === id)?.code ?? "";
  const shown = sectionId === "all" ? sections : sections.filter((row) => row.id === sectionId);

  const quickOrder = async (type: CounterOrderType) => {
    if (busy) return;

    setBusy(true);

    try {
      const order = await createOrder({ terminal_id: pos.terminal.id, order_type: type }, createIdempotencyKey());

      pos.openOrder(order.id);
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const tap = (table: FloorTable) => {
    if (merging) {
      if (!canMerge(table)) return;

      setMerging((current) => (current?.includes(table.id) ? current.filter((id) => id !== table.id) : [...(current ?? []), table.id]));
      return;
    }

    if (table.order) {
      pos.openOrder(table.order.id);
      return;
    }

    setPicked(table);
  };

  const doMerge = async () => {
    if (!merging || merging.length < 2) return;

    setBusy(true);

    try {
      await mergeTables(merging[0], merging.slice(1));
      toast.success(t("floor.merged"));
      setMerging(null);
      void floor.refetch();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="me-auto flex items-center gap-2 type-page-title text-fg">
          {t("floor.title")}
          <span title={floor.live ? t("floor.live") : t("floor.polling")} className={`inline-flex items-center gap-1 type-caption ${floor.live ? "text-success" : "text-fg-muted"}`}>
            <Radio aria-hidden="true" className="size-3.5" />
            {floor.live ? t("floor.live") : t("floor.polling")}
          </span>
        </h1>
        <Button variant="outline" size="lg" className="rounded-xl" disabled={busy} onClick={() => void quickOrder("takeaway")}>
          <ShoppingBag aria-hidden="true" className="size-4" />
          {t("orderType.takeaway")}
        </Button>
        <Button variant="outline" size="lg" className="rounded-xl" disabled={busy} onClick={() => void quickOrder("drive_thru")}>
          <Car aria-hidden="true" className="size-4" />
          {t("orderType.drive_thru")}
        </Button>
        {merging ? (
          <>
            <Button size="lg" className="rounded-xl" disabled={merging.length < 2 || busy} onClick={() => void doMerge()}>
              <Combine aria-hidden="true" className="size-4" />
              {t("floor.mergeCount", { count: merging.length })}
            </Button>
            <Button variant="ghost" size="lg" onClick={() => setMerging(null)}>
              {t("common.cancel")}
            </Button>
          </>
        ) : (
          <Button variant="secondary" size="lg" className="rounded-xl" onClick={() => setMerging([])}>
            <Combine aria-hidden="true" className="size-4" />
            {t("floor.merge")}
          </Button>
        )}
      </div>

      {merging && <p className="rounded-card border border-info/30 bg-info/10 p-3 type-body-sm text-fg">{t("floor.mergeHint")}</p>}

      {sections.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          <ChoiceChip selected={sectionId === "all"} onClick={() => setSectionId("all")}>
            {t("floor.allSections")}
          </ChoiceChip>
          {sections.map((row) => (
            <ChoiceChip key={row.id} selected={sectionId === row.id} count={row.tables.length} onClick={() => setSectionId(row.id)}>
              {row.name}
            </ChoiceChip>
          ))}
        </div>
      )}

      {floor.isLoading ? (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-6">
          {Array.from({ length: 12 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : allTables.length === 0 ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <EmptyState title={t("floor.empty")} description={t("floor.emptyHint")} />
        </div>
      ) : (
        shown.map((section) => (
          <section key={section.id} className="space-y-3">
            {sections.length > 1 && <h2 className="type-section-title text-fg">{section.name}</h2>}
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6">
              {section.tables
                .filter((table) => table.is_active)
                .map((table) => {
                  const selected = merging?.includes(table.id);
                  const tone = tableTone(table);
                  const hold = table.order ? null : readHold(table.reservation_hold);
                  const holdAt = hold ? holdTime(hold, i18n.language) : null;

                  return (
                    <li key={table.id}>
                      <button
                        type="button"
                        onClick={() => tap(table)}
                        disabled={Boolean(merging) && !canMerge(table)}
                        className={`flex min-h-28 w-full flex-col justify-between gap-2 rounded-2xl border-2 bg-surface p-4 text-start shadow-sm transition-colors hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring disabled:opacity-50 ${
                          selected ? "border-brand-primary bg-brand-soft" : tone === "warning" ? "border-warning/50" : tone === "success" ? "border-success/40" : "border-border"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-2xl font-bold text-fg">
                            <bdi>{table.code}</bdi>
                          </span>
                          <Badge variant={tone}>{table.merged_into ? t("floor.joined", { code: codeOf(table.merged_into) }) : t(`tableStatus.${table.status}`)}</Badge>
                        </div>
                        <div className="flex items-center justify-between gap-2 type-caption text-fg-secondary">
                          <span className="inline-flex items-center gap-1">
                            <Users aria-hidden="true" className="size-3.5" />
                            {table.order?.guests ?? table.seats}
                          </span>
                          {table.order && <span className="font-semibold text-fg">#{table.order.daily_no}</span>}
                        </div>
                        {hold && (
                          <span className="inline-flex items-center gap-1 rounded-control bg-info/10 px-2 py-0.5 type-caption font-semibold text-info">
                            <CalendarClock aria-hidden="true" className="size-3.5" />
                            {holdAt ? t("tableHold.badgeAt", { time: holdAt }) : t("tableHold.badge")}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
            </ul>
          </section>
        ))
      )}

      <TableSheet table={picked} members={allTables.filter((row) => picked && row.merged_into === picked.id)} onClose={() => setPicked(null)} onChanged={() => void floor.refetch()} />
    </div>
  );
}

function TableSheet({ table, members, onClose, onChanged }: { table: FloorTable | null; members: FloorTable[]; onClose: () => void; onChanged: () => void }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const [guests, setGuests] = useState(2);
  const [busy, setBusy] = useState(false);

  const act = async (run: () => Promise<unknown>) => {
    setBusy(true);

    try {
      await run();
      onChanged();
      onClose();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(false);
    }
  };

  const [confirm, setConfirm] = useState<{ hold: TableHold; reservationId?: string } | null>(null);
  const hold = table ? readHold(table.reservation_hold) : null;
  const holdAt = hold ? holdTime(hold, i18n.language) : null;

  /*
   * X1: a reservation soon on this table may
   * stop the order (confirm / block mode) —
   * ask, then send again with
   * acknowledge_table_hold. In warn mode the
   * order opens with a notice.
   */
  const open = async (options: { acknowledge?: boolean; reservationId?: string } = {}) => {
    if (!table) return;

    setBusy(true);

    try {
      const order = await createOrder(
        {
          terminal_id: pos.terminal.id,
          order_type: "dine_in",
          table_id: table.id,
          guests,
          ...(options.acknowledge ? { acknowledge_table_hold: true } : {}),
          ...(options.reservationId ? { reservation_id: options.reservationId } : {}),
        },
        createIdempotencyKey(),
      );
      const soon = !options.acknowledge && !options.reservationId ? readHold(order.table_hold) : null;

      if (soon) {
        const at = holdTime(soon, i18n.language);

        toast.warning(at ? t("tableHold.openedAt", { time: at }) : t("tableHold.opened"));
      }

      setConfirm(null);
      onClose();
      pos.openOrder(order.id);
    } catch (error) {
      if (errorCode(error) === "POS_TABLE_RESERVED" && !options.acknowledge) {
        setConfirm({ hold: holdFromError(errorData(error)), reservationId: options.reservationId });
      } else {
        setConfirm(null);
        showError(error);
      }
    } finally {
      setBusy(false);
    }
  };

  const confirmAt = confirm ? holdTime(confirm.hold, i18n.language) : null;

  return (
    <Sheet open={table !== null} onOpenChange={(value) => !value && onClose()}>
      {table && (
        <SheetContent size="sm" title={tableLabel(table.code, t, "floor.tableTitle")} description={t("floor.seats", { count: table.seats })} closeLabel={t("common.close")}>
          <SheetBody className="space-y-5">
            <Badge variant={tableTone(table)}>{t(`tableStatus.${table.status}`)}</Badge>
            {members.length > 0 && <p className="type-body-sm text-fg-secondary">{t("floor.mergedWith", { codes: members.map((row) => row.code).join("، ") })}</p>}
            {hold && !table.order && (
              <InfoBanner
                tone="info"
                icon={<CalendarClock />}
                title={holdAt ? t("tableHold.titleAt", { time: holdAt }) : t("tableHold.title")}
                description={[hold.guestName, hold.guests ? t("tableHold.guests", { count: hold.guests }) : null].filter(Boolean).join(" · ") || t("tableHold.hint")}
              />
            )}
            {table.status === "available" && !table.merged_into && (
              <div className="space-y-2">
                <p className="type-label text-fg">{t("floor.guests")}</p>
                <Stepper aria-label={t("floor.guests")} value={guests} onValueChange={setGuests} min={1} max={500} decreaseLabel={t("common.decrease")} increaseLabel={t("common.increase")} />
              </div>
            )}
          </SheetBody>
          <SheetFooter className="flex-col items-stretch sm:flex-row sm:items-center">
            {table.status === "available" && !table.merged_into && (
              <>
                <Button variant="outline" disabled={busy} onClick={() => void act(() => setTableStatus(table.id, "blocked"))}>
                  {t("floor.block")}
                </Button>
                {hold?.reservationId && (
                  <Button size="lg" variant="secondary" className="rounded-xl" disabled={busy || !pos.canSell} onClick={() => void open({ reservationId: hold.reservationId! })}>
                    <CalendarClock aria-hidden="true" className="size-4" />
                    {t("tableHold.seat")}
                  </Button>
                )}
                <Button size="lg" className="rounded-xl" isLoading={busy} disabled={!pos.canSell} onClick={() => void open()}>
                  {t("floor.openOrder")}
                </Button>
              </>
            )}
            {(table.status === "cleaning" || table.status === "blocked") && (
              <Button size="lg" className="rounded-xl" isLoading={busy} onClick={() => void act(() => setTableStatus(table.id, "available"))}>
                {t("floor.markAvailable")}
              </Button>
            )}
            {members.length > 0 && (
              <Button variant="outline" disabled={busy} onClick={() => void act(() => unmergeTable(table.id))}>
                {t("floor.unmerge")}
              </Button>
            )}
          </SheetFooter>
        </SheetContent>
      )}
      <ConfirmDialog
        open={confirm !== null}
        onOpenChange={(value) => !value && setConfirm(null)}
        title={t("tableHold.confirmTitle")}
        description={confirmAt ? t("tableHold.confirmAt", { time: confirmAt }) : t("tableHold.confirm")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("tableHold.confirmButton")}
        confirmVariant="primary"
        onConfirm={() => open({ acknowledge: true, reservationId: confirm?.reservationId })}
      />
    </Sheet>
  );
}
