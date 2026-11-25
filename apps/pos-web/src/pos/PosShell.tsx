import {
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  BellRing,
  CalendarClock,
  FileBarChart,
  Globe,
  LayoutGrid,
  Lock,
  ReceiptText,
  Settings,
  UtensilsCrossed,
  Wallet,
} from "lucide-react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  Input,
  SearchInput,
} from "@onsetway/ui";

import {
  WaiterCalls,
} from "../qr/WaiterCalls";

import {
  CallAlarm,
} from "../qr/CallAlarm";

import {
  OnlineAlarm,
} from "../online/OnlineAlarm";

import {
  OnlineOrdersView,
} from "../online/OnlineOrdersView";

import {
  useOnlineOrders,
} from "../online/online-api";

import {
  isNewOnline,
} from "../online/online-logic";

import {
  ReservationsView,
  useBookings,
} from "../reservations/ReservationsView";

import {
  dayOf,
  groupOf,
} from "../reservations/bookings-logic";

import {
  DeviceView,
} from "./DeviceView";

import {
  DrawerView,
} from "./DrawerView";

import {
  FloorView,
} from "./FloorView";

import {
  OrdersView,
} from "./OrdersView";

import {
  OrderView,
} from "./OrderView";

import {
  PosGuideButton,
} from "./PosGuideButton";

import {
  getShift,
  listOpenShifts,
} from "./pos-api";

import {
  EMPTY_DRAFT,
  PosContext,
  type DraftOrder,
  type PosState,
  type PosView,
} from "./pos-context";

import {
  ReportsView,
} from "./ReportsView";

import {
  onDrained,
  onIdMapped,
  startSync,
  useSync,
} from "./offline/sync-store";

import {
  orderKey,
} from "./use-order";

import {
  lockOperator,
  type PosOperator,
} from "./terminal-store";

/*
 * ==========================================
 * POS SHELL
 * ==========================================
 *
 * Slim rail on the start side (bottom bar on a
 * phone), a top bar with the menu search and
 * the shift status, and the chosen screen.
 */
const NAV: { view: PosView; icon: ReactNode }[] = [
  { view: "floor", icon: <LayoutGrid aria-hidden="true" className="size-5" /> },
  { view: "order", icon: <UtensilsCrossed aria-hidden="true" className="size-5" /> },
  { view: "orders", icon: <ReceiptText aria-hidden="true" className="size-5" /> },
  { view: "online", icon: <Globe aria-hidden="true" className="size-5" /> },
  { view: "bookings", icon: <CalendarClock aria-hidden="true" className="size-5" /> },
  { view: "calls", icon: <BellRing aria-hidden="true" className="size-5" /> },
  { view: "drawer", icon: <Wallet aria-hidden="true" className="size-5" /> },
  { view: "reports", icon: <FileBarChart aria-hidden="true" className="size-5" /> },
  { view: "device", icon: <Settings aria-hidden="true" className="size-5" /> },
];

function initials(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "?"
  );
}

export function PosShell({ operator }: { operator: PosOperator }) {
  const { t } = useTranslation("pos/pos");
  const queryClient = useQueryClient();
  const terminal = operator.terminal;
  const branchId = terminal.branch_id;
  const [view, setView] = useState<PosView>("floor");
  const [orderId, setOrderId] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftOrder>(EMPTY_DRAFT);
  const [menuSearch, setMenuSearch] = useState("");
  const [plu, setPlu] = useState<{ code: string; seq: number } | null>(null);
  const [pluText, setPluText] = useState("");

  const work = useQuery({
    queryKey: ["pos", "work", terminal.id],
    queryFn: async () => {
      const shifts = await listOpenShifts(branchId);
      const mine = shifts.find((row) => row.terminal_id === terminal.id);

      if (!mine) {
        return { shift: null, session: null };
      }

      const full = await getShift(mine.id);
      const session = (full.cash_sessions ?? []).find((row) => row.status === "open") ?? null;

      return { shift: full, session };
    },
    staleTime: 30_000,
  });

  /*
   * Offline queue: start replaying; when a
   * local order gets its server id, follow it.
   */
  const sync = useSync();

  useEffect(() => {
    startSync();

    const stopMapped = onIdMapped((localId, serverId) => {
      const local = queryClient.getQueryData(orderKey(localId));

      if (local) {
        void queryClient.invalidateQueries({ queryKey: orderKey(serverId) });
      }

      setOrderId((current) => (current === localId ? serverId : current));
    });
    const stopDrained = onDrained(() => void queryClient.invalidateQueries({ queryKey: ["pos"] }));

    return () => {
      stopMapped();
      stopDrained();
    };
  }, [queryClient]);

  const waiting = sync.queue.filter((row) => row.status === "pending").length;
  const failing = sync.queue.length - waiting;

  const shift = work.data?.shift ?? null;
  const cashSession = work.data?.session ?? null;

  const state: PosState = useMemo(
    () => ({
      operator,
      terminal,
      branchId,
      shift,
      cashSession,
      workLoading: work.isLoading,
      refreshWork: () => void work.refetch(),
      canSell: Boolean(shift && cashSession),
      view,
      setView,
      orderId,
      openOrder: (id) => {
        setOrderId(id);

        if (id) {
          setView("order");
        } else {
          setDraft(EMPTY_DRAFT);
        }
      },
      draft,
      setDraft,
      menuSearch,
      setMenuSearch,
      plu,
      submitPlu: (code) => {
        setPlu({ code, seq: Date.now() });
        setView("order");
      },
      consumePlu: (seq) => setPlu((current) => (current?.seq === seq ? null : current)),
    }),
    [operator, terminal, branchId, shift, cashSession, work, view, orderId, draft, menuSearch, plu],
  );

  const needsWork = !state.canSell && (view === "order" || view === "floor");
  const onlineOrders = useOnlineOrders(branchId);
  const newOnline = (onlineOrders.data ?? []).filter(isNewOnline).length;
  // bookings due within the hour (the rail's count)
  const todaysBookings = useBookings(branchId, dayOf(new Date()));
  const dueSoon = (todaysBookings.data ?? []).filter((row) => groupOf(row, Date.now()) === "soon").length;
  const railCount = (view: PosView) => (view === "online" ? newOnline : view === "bookings" ? dueSoon : 0);

  return (
    <PosContext.Provider value={state}>
      <CallAlarm branchId={branchId} onOpen={() => setView("calls")} />
      <OnlineAlarm branchId={branchId} here={view === "online"} onOpen={() => setView("online")} />
      <div className="flex min-h-[calc(100dvh-4rem)] bg-app-bg">
        {/* Rail (tablet / desktop) */}
        <nav aria-label={t("nav.label")} className="sticky top-16 hidden h-[calc(100dvh-4rem)] w-24 shrink-0 flex-col items-center gap-1 border-e border-border bg-surface py-4 md:flex">
          {NAV.map((item) => (
            <RailButton key={item.view} active={view === item.view} icon={item.icon} label={t(`nav.${item.view}`)} count={railCount(item.view)} onClick={() => setView(item.view)} />
          ))}
          <div className="mt-auto flex flex-col items-center gap-2">
            <span title={operator.fullName} className="flex size-11 items-center justify-center rounded-full bg-brand-soft type-label font-semibold text-brand-primary">
              {initials(operator.fullName)}
            </span>
            <Button variant="ghost" size="sm" onClick={lockOperator} aria-label={t("nav.lock")}>
              <Lock aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col pb-20 md:pb-0">
          {/* Top bar */}
          <header className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-4 py-3">
            <div className="min-w-48 flex-1">
              <SearchInput
                aria-label={t("top.search")}
                placeholder={t("top.search")}
                value={menuSearch}
                onChange={(event) => {
                  setMenuSearch(event.target.value);

                  if (view !== "order") setView("order");
                }}
                className="h-12 rounded-xl"
              />
            </div>
            {/* W2 §9: quick code → the item goes on the order */}
            <form
              className="w-32"
              onSubmit={(event) => {
                event.preventDefault();

                const code = pluText.trim();

                if (!code) return;

                state.submitPlu(code);
                setPluText("");
              }}
            >
              <Input
                aria-label={t("plu.label")}
                placeholder={t("plu.placeholder")}
                value={pluText}
                maxLength={12}
                dir="ltr"
                autoComplete="off"
                enterKeyHint="go"
                onChange={(event) => setPluText(event.target.value.replace(/[^\p{L}\p{N}]/gu, ""))}
                className="h-12 rounded-xl text-center font-semibold tracking-wider"
              />
            </form>
            <button type="button" onClick={() => setView("device")} className="rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring" aria-label={t("sync.title")}>
              <Badge variant={failing ? "danger" : !sync.online ? "warning" : sync.syncing || waiting ? "info" : "success"}>
                {failing ? t("sync.pillAttention", { count: failing }) : !sync.online ? t("sync.offline") : sync.syncing || waiting ? t("sync.pillSyncing", { count: waiting }) : t("sync.online")}
              </Badge>
            </button>
            <PosGuideButton view={view} />
            <Badge variant={state.canSell ? "success" : "warning"}>{state.canSell ? t("top.shiftOpen") : shift ? t("top.drawerClosed") : t("top.shiftClosed")}</Badge>
            <span className="hidden type-body-sm text-fg-secondary sm:inline">{terminal.name}</span>
            <span className="type-body-sm font-medium text-fg">{operator.fullName}</span>
            <Button variant="ghost" size="sm" className="md:hidden" onClick={lockOperator} aria-label={t("nav.lock")}>
              <Lock aria-hidden="true" className="size-4" />
            </Button>
          </header>

          <main className="min-h-0 flex-1">
            {needsWork ? (
              <div className="p-4">
                <div className="rounded-card border border-border bg-surface py-10">
                  <EmptyState
                    icon={<Wallet aria-hidden="true" className="size-6" />}
                    title={work.isLoading ? t("work.loading") : t("work.needOpen")}
                    description={t("work.needOpenHint")}
                    action={
                      <Button size="lg" className="rounded-xl" onClick={() => setView("drawer")}>
                        {t("nav.drawer")}
                      </Button>
                    }
                  />
                </div>
              </div>
            ) : (
              <>
                {view === "floor" && <FloorView />}
                {view === "order" && <OrderView />}
                {view === "orders" && <OrdersView />}
                {view === "online" && <OnlineOrdersView />}
                {view === "bookings" && <ReservationsView />}
                {view === "calls" && <WaiterCalls />}
                {view === "drawer" && <DrawerView />}
                {view === "reports" && <ReportsView />}
                {view === "device" && <DeviceView />}
              </>
            )}
          </main>
        </div>

        {/* Bottom bar (phone) */}
        <nav aria-label={t("nav.label")} className="fixed inset-x-0 bottom-0 z-30 flex gap-1 overflow-x-auto border-t border-border bg-surface px-2 py-1 md:hidden">
          {NAV.map((item) => (
            <RailButton key={item.view} compact active={view === item.view} icon={item.icon} label={t(`nav.${item.view}`)} count={railCount(item.view)} onClick={() => setView(item.view)} />
          ))}
        </nav>
      </div>
    </PosContext.Provider>
  );
}

function RailButton({ active, icon, label, onClick, compact = false, count = 0 }: { active: boolean; icon: ReactNode; label: string; onClick: () => void; compact?: boolean; count?: number }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? "page" : undefined}
      className={`flex shrink-0 flex-col items-center justify-center gap-1 rounded-2xl px-2 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
        compact ? "min-h-14 min-w-16" : "min-h-16 w-20"
      } ${active ? "bg-brand-soft text-brand-primary" : "text-fg-secondary hover:bg-surface-muted hover:text-fg"}`}
    >
      <span className="relative">
        {icon}
        {count > 0 && (
          <span className="absolute -end-3 -top-2 flex min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[0.7rem] font-bold leading-5 text-white" aria-hidden="true">
            {count > 99 ? "99+" : count}
          </span>
        )}
      </span>
      <span className="type-caption font-medium leading-tight">
        {label}
        {count > 0 && <span className="sr-only"> ({count})</span>}
      </span>
    </button>
  );
}
