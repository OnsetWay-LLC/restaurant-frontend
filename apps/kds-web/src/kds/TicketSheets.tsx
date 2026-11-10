import {
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  Flame,
  PauseCircle,
} from "lucide-react";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
  Spinner,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  errorMessage,
} from "./errors";

import {
  usePrinters,
} from "./use-printers";

import type {
  Station,
} from "./kds-api";

import {
  REPORT_86_REASONS,
  WASTE_REASONS,
  fireCourse,
  holdCourse,
  itemAction,
  listCourses,
  listEvents,
  moveTicket,
  report86,
  reportWaste,
  reprintTicket,
  setPriority,
  type CourseState,
  type ItemResult,
  type KdsEvent,
  type KdsItem,
  type KdsTicket,
  type Priority,
  type Report86Reason,
  type WasteReason,
} from "./kds-tickets";

export type OpenSheet =
  | { kind: "priority"; ticket: KdsTicket }
  | { kind: "move"; ticket: KdsTicket }
  | { kind: "reprint"; ticket: KdsTicket }
  | { kind: "courses"; ticket: KdsTicket }
  | { kind: "history"; ticket: KdsTicket }
  | { kind: "void"; ticket: KdsTicket; item: KdsItem }
  | { kind: "item-more"; ticket: KdsTicket; item: KdsItem };

/*
 * ==========================================
 * TICKET SHEETS (K1)
 * ==========================================
 */
export function TicketSheets({
  sheet,
  branchId,
  stations,
  canFireCourse,
  onClose,
  onTicket,
  onItem,
  onRefresh,
}: {
  sheet: OpenSheet | null;
  branchId: string;
  stations: readonly Station[];
  canFireCourse: boolean;
  onClose: () => void;
  onTicket: (ticket: KdsTicket) => void;
  onItem: (ticketId: string, result: ItemResult) => void;
  onRefresh: () => void;
}) {
  const { t } = useTranslation("kds/kds");
  const title = sheet ? t(`kds.sheets.${sheet.kind}`, { number: sheet.ticket.daily_no ?? "—", name: "item" in sheet ? sheet.item.name : "" }) : "";

  return (
    <Sheet open={sheet !== null} onOpenChange={(open) => !open && onClose()}>
      {sheet && (
        <SheetContent size="sm" title={title} closeLabel={t("kds.close")}>
          {sheet.kind === "priority" && <PriorityBody ticket={sheet.ticket} onDone={(ticket) => { onTicket(ticket); onClose(); }} />}
          {sheet.kind === "move" && <MoveBody ticket={sheet.ticket} stations={stations} onDone={(ticket) => { onTicket(ticket); onClose(); onRefresh(); }} />}
          {sheet.kind === "reprint" && <ReprintBody ticket={sheet.ticket} branchId={branchId} onDone={onClose} />}
          {sheet.kind === "courses" && <CoursesBody ticket={sheet.ticket} canFire={canFireCourse} onChanged={onRefresh} />}
          {sheet.kind === "history" && <HistoryBody ticket={sheet.ticket} branchId={branchId} />}
          {sheet.kind === "void" && <VoidBody ticket={sheet.ticket} item={sheet.item} onDone={(result) => { onItem(sheet.ticket.id, result); onClose(); }} />}
          {sheet.kind === "item-more" && <ItemMoreBody item={sheet.item} onDone={onClose} />}
        </SheetContent>
      )}
    </Sheet>
  );
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async <T,>(action: () => Promise<T>, onResult: (result: T) => void) => {
    setBusy(true);
    setError(null);

    try {
      onResult(await action());
    } catch (failure) {
      setError(errorMessage(failure, "errors.action"));
    } finally {
      setBusy(false);
    }
  };

  return { busy, error, run };
}

function Body({ error, footer, children }: { error: string | null; footer: ReactNode; children: ReactNode }) {
  return (
    <>
      <SheetBody className="space-y-4">
        {error && (
          <div role="alert">
            <InfoBanner tone="danger" title={error} />
          </div>
        )}
        {children}
      </SheetBody>
      <SheetFooter>{footer}</SheetFooter>
    </>
  );
}

function PriorityBody({ ticket, onDone }: { ticket: KdsTicket; onDone: (ticket: KdsTicket) => void }) {
  const { t } = useTranslation("kds/kds");
  const [value, setValue] = useState<Priority>(ticket.priority);
  const { busy, error, run } = useAction();

  return (
    <Body
      error={error}
      footer={
        <Button size="lg" isLoading={busy} disabled={value === ticket.priority} onClick={() => void run(() => setPriority(ticket.id, value), onDone)}>
          {t("kds.save")}
        </Button>
      }
    >
      <SegmentedControl
        aria-label={t("kds.actions.priority")}
        dir={i18n.dir()}
        value={String(value)}
        onValueChange={(next) => setValue(Number(next) as Priority)}
        options={([0, 1, 2] as const).map((level) => ({ value: String(level), label: t(`kds.priority.${level}`) }))}
      />
      <p className="type-body-sm text-fg-secondary">{t("kds.priorityHint")}</p>
    </Body>
  );
}

function MoveBody({ ticket, stations, onDone }: { ticket: KdsTicket; stations: readonly Station[]; onDone: (ticket: KdsTicket) => void }) {
  const { t } = useTranslation("kds/kds");
  const others = stations.filter((row) => row.id !== ticket.station_id);
  const [stationId, setStationId] = useState(others[0]?.id ?? "");
  const { busy, error, run } = useAction();

  return (
    <Body
      error={error}
      footer={
        <Button size="lg" isLoading={busy} disabled={!stationId} onClick={() => void run(() => moveTicket(ticket.id, stationId), onDone)}>
          {t("kds.actions.move")}
        </Button>
      }
    >
      {others.length === 0 ? (
        <p className="type-body-sm text-fg-secondary">{t("kds.noOtherStation")}</p>
      ) : (
        <FormField id="kds-move-station" label={t("station")}>
          <Select aria-label={t("station")} dir={i18n.dir()} value={stationId} onValueChange={setStationId} options={others.map((row) => ({ value: row.id, label: row.name }))} />
        </FormField>
      )}
    </Body>
  );
}

const DEFAULT_PRINTER = "__default__";

function ReprintBody({ ticket, branchId, onDone }: { ticket: KdsTicket; branchId: string; onDone: () => void }) {
  const { t } = useTranslation("kds/kds");
  const printers = usePrinters(branchId);
  const [printerId, setPrinterId] = useState(DEFAULT_PRINTER);
  const { busy, error, run } = useAction();

  return (
    <Body
      error={error}
      footer={
        <Button
          size="lg"
          isLoading={busy}
          onClick={() =>
            void run(
              () => reprintTicket(ticket.id, printerId === DEFAULT_PRINTER ? undefined : printerId),
              () => {
                toast.success(t("kds.reprinted"));
                onDone();
              },
            )
          }
        >
          {t("kds.actions.reprint")}
        </Button>
      }
    >
      <FormField id="kds-reprint-printer" label={t("kds.printer")}>
        <Select
          aria-label={t("kds.printer")}
          dir={i18n.dir()}
          value={printerId}
          onValueChange={setPrinterId}
          options={[{ value: DEFAULT_PRINTER, label: t("kds.stationPrinter") }, ...(printers ?? []).map((row) => ({ value: row.id, label: row.name }))]}
        />
      </FormField>
    </Body>
  );
}

function CoursesBody({ ticket, canFire, onChanged }: { ticket: KdsTicket; canFire: boolean; onChanged: () => void }) {
  const { t } = useTranslation("kds/kds");
  const [courses, setCourses] = useState<CourseState[] | null>(null);
  const [reload, setReload] = useState(0);
  const { busy, error, run } = useAction();

  useEffect(() => {
    let stop = false;

    listCourses(ticket.order_id)
      .then((rows) => !stop && setCourses(rows))
      .catch(() => !stop && setCourses([]));

    return () => {
      stop = true;
    };
  }, [ticket.order_id, reload]);

  const changed = () => {
    setReload((value) => value + 1);
    onChanged();
  };

  return (
    <Body error={error} footer={null}>
      {courses === null ? (
        <Spinner label={t("loading")} />
      ) : courses.length === 0 ? (
        <EmptyState title={t("kds.noCourses")} />
      ) : (
        <ul className="space-y-2">
          {courses.map((row) => {
            const held = row.status === "held";
            const done = row.status === "completed" || row.status === "bumped";

            return (
              <li key={row.course} className="flex flex-wrap items-center justify-between gap-2 rounded-control border border-border p-3">
                <div className="flex items-center gap-2">
                  <span className="type-body font-semibold text-fg">{t("course", { course: row.course })}</span>
                  <Badge variant={held ? "warning" : done ? "success" : "info"}>{t(`kds.courseStatus.${row.status}`, { defaultValue: row.status })}</Badge>
                  {row.items > 0 && <span className="type-caption text-fg-secondary">{t("lines", { count: row.items })}</span>}
                </div>
                {canFire && held && (
                  <Button
                    size="sm"
                    isLoading={busy}
                    onClick={() =>
                      void run(
                        () => fireCourse(ticket.order_id, row.course),
                        (result) => {
                          toast.success(result.early_fire ? t("kds.firedEarly") : t("kds.fired"));
                          changed();
                        },
                      )
                    }
                  >
                    <Flame aria-hidden="true" className="size-4" />
                    {t("kds.fire")}
                  </Button>
                )}
                {canFire && !held && !done && (
                  <Button size="sm" variant="outline" isLoading={busy} onClick={() => void run(() => holdCourse(ticket.order_id, row.course), changed)}>
                    <PauseCircle aria-hidden="true" className="size-4" />
                    {t("kds.hold")}
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Body>
  );
}

function HistoryBody({ ticket, branchId }: { ticket: KdsTicket; branchId: string }) {
  const { t } = useTranslation("kds/kds");
  const [events, setEvents] = useState<KdsEvent[] | null>(null);

  useEffect(() => {
    let stop = false;

    listEvents(branchId, ticket.id)
      .then((rows) => !stop && setEvents(rows))
      .catch(() => !stop && setEvents([]));

    return () => {
      stop = true;
    };
  }, [branchId, ticket.id]);

  return (
    <Body error={null} footer={null}>
      {events === null ? (
        <Spinner label={t("loading")} />
      ) : events.length === 0 ? (
        <EmptyState title={t("kds.noEvents")} />
      ) : (
        <ol className="space-y-2">
          {events.map((row) => (
            <li key={row.id} className="rounded-control bg-surface-muted p-3">
              <p className="type-body-sm font-semibold text-fg">
                {t(`kds.events.${row.action}`, { defaultValue: t("kds.events.other") })}
                {row.item_name && (
                  <>
                    {" · "}
                    <bdi>{row.item_name}</bdi>
                  </>
                )}
              </p>
              <p className="type-caption text-fg-secondary">
                {row.actor_name && <bdi>{row.actor_name} · </bdi>}
                {row.at ? formatDateTime(row.at, i18n.language) : ""}
              </p>
            </li>
          ))}
        </ol>
      )}
    </Body>
  );
}

function VoidBody({ ticket, item, onDone }: { ticket: KdsTicket; item: KdsItem; onDone: (result: ItemResult) => void }) {
  const { t } = useTranslation("kds/kds");
  const [reason, setReason] = useState("");
  const { busy, error, run } = useAction();

  return (
    <Body
      error={error}
      footer={
        <Button size="lg" variant="destructive" isLoading={busy} disabled={reason.trim().length < 3} onClick={() => void run(() => itemAction(ticket.id, item.id, "void-request", { reason: reason.trim() }), onDone)}>
          {t("kds.itemActions.void-request")}
        </Button>
      }
    >
      <p className="type-body-sm text-fg-secondary">{t("kds.voidHint")}</p>
      <FormField id="kds-void-reason" label={t("kds.reason")} required>
        <Textarea rows={3} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
      </FormField>
    </Body>
  );
}

function ItemMoreBody({ item, onDone }: { item: KdsItem; onDone: () => void }) {
  const { t } = useTranslation("kds/kds");
  const [mode, setMode] = useState<"86" | "waste">("86");
  const [reason86, setReason86] = useState<Report86Reason>("out_of_stock");
  const [wasteReason, setWasteReason] = useState<WasteReason>("spoiled");
  const [qty, setQty] = useState("");
  const [note, setNote] = useState("");
  const { busy, error, run } = useAction();
  const qtyNumber = qty.trim() ? Number(qty) : null;
  const qtyBad = qtyNumber !== null && (!Number.isFinite(qtyNumber) || qtyNumber <= 0 || qtyNumber > Number(item.quantity || 1));

  const submit = () => {
    if (mode === "86") {
      void run(
        () => report86(item.id, { reason_code: reason86, note: note.trim() || undefined }),
        (result) => {
          toast.success(result.already_reported ? t("kds.report86.already") : t("kds.report86.done"));
          onDone();
        },
      );
      return;
    }

    void run(
      () => reportWaste(item.id, { reason_code: wasteReason, qty: qtyNumber ?? undefined, note: note.trim() || undefined }),
      () => {
        toast.success(t("kds.waste.done"));
        onDone();
      },
    );
  };

  return (
    <Body
      error={error}
      footer={
        <Button size="lg" variant="destructive" isLoading={busy} disabled={mode === "waste" && qtyBad} onClick={submit}>
          {mode === "86" ? t("kds.report86.submit") : t("kds.waste.submit")}
        </Button>
      }
    >
      <SegmentedControl
        aria-label={t("kds.sheets.item-more", { name: item.name })}
        dir={i18n.dir()}
        value={mode}
        onValueChange={(next) => setMode(next === "waste" ? "waste" : "86")}
        options={[
          { value: "86", label: t("kds.report86.tab") },
          { value: "waste", label: t("kds.waste.tab") },
        ]}
      />
      <p className="type-body-sm text-fg-secondary">{mode === "86" ? t("kds.report86.hint") : t("kds.waste.hint")}</p>
      {mode === "86" ? (
        <FormField id="kds-86-reason" label={t("kds.reason")}>
          <Select aria-label={t("kds.reason")} dir={i18n.dir()} value={reason86} onValueChange={(next) => setReason86(next as Report86Reason)} options={REPORT_86_REASONS.map((value) => ({ value, label: t(`kds.report86.reasons.${value}`) }))} />
        </FormField>
      ) : (
        <>
          <FormField id="kds-waste-reason" label={t("kds.reason")}>
            <Select aria-label={t("kds.reason")} dir={i18n.dir()} value={wasteReason} onValueChange={(next) => setWasteReason(next as WasteReason)} options={WASTE_REASONS.map((value) => ({ value, label: t(`kds.waste.reasons.${value}`) }))} />
          </FormField>
          <FormField id="kds-waste-qty" label={t("kds.waste.qty")} description={t("kds.waste.qtyHint")} error={qtyBad ? t("kds.waste.qtyBad") : undefined}>
            <Input inputMode="decimal" dir="ltr" value={qty} onChange={(event) => setQty(event.target.value)} />
          </FormField>
        </>
      )}
      <FormField id="kds-item-note" label={t("kds.note")}>
        <Textarea rows={2} maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
      </FormField>
    </Body>
  );
}
