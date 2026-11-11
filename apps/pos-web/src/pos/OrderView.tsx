import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  Coffee,
  Layers,
  LayoutGrid,
  Minus,
  Plus,
  ShoppingCart,
  Sparkles,
  Star,
  UtensilsCrossed,
} from "lucide-react";

import {
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buildMenuView,
  defaultSelection,
  formatMenuPrice,
  groupsOf,
  mediaUrl,
  pickedOptions,
  selectionProblems,
  type ItemView,
  type Selection,
} from "@onsetway/menu-renderer";

import {
  Badge,
  EmptyState,
  Sheet,
  SheetContent,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  ItemSheet,
} from "./ItemSheet";

import {
  formatMoney,
  formatQuantity,
  milliToString,
} from "./money";

import {
  smartAddLine,
  smartCreateOrder,
  smartSetQuantity,
} from "./offline/offline-actions";

import {
  needsServer,
  useSync,
} from "./offline/sync-store";

import {
  OrderPanel,
} from "./OrderPanel";

import {
  PosCombos,
} from "./combos/PosCombos";

import {
  OrderSheets,
} from "./OrderSheets";

import type {
  OrderControls,
  OrderSheet,
} from "./order-types";

import {
  getBranchMenu,
  getCustomer,
  getFavorites,
  lookupPlu,
  pinFavorite,
  undoLast,
  unpinFavorite,
  type NewLine,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  errorCode,
  showError,
} from "./pos-errors";

import {
  activeLines,
  amountDue,
  isActiveOrder,
  isEditable,
  undoLeft,
} from "./pos-logic";

import type {
  FavoritesReply,
  OrderDetail,
  OrderLine,
  OrderRow,
} from "./pos-types";

import {
  useOrder,
} from "./use-order";

import {
  useOrdersList,
} from "./use-orders-list";

/*
 * ==========================================
 * NEW ORDER / ORDER SCREEN
 * ==========================================
 *
 * Category cards, the item grid and the order
 * panel on the end side (a floating cart
 * button + sheet on a phone). The menu comes
 * from GET /menu/branch-menu with channel =
 * the order type (§3).
 */
export function OrderView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const queryClient = useQueryClient();
  const current = useOrder(pos.orderId);
  const order = current.order;
  const channel = order?.order_type ?? pos.draft.type;
  const language = i18n.language;
  const [sheet, setSheet] = useState<OrderSheet | null>(null);
  const [sectionId, setSectionId] = useState("all");
  const [cartOpen, setCartOpen] = useState(false);
  const [undoAt, setUndoAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const menuQuery = useQuery({
    queryKey: ["pos", "menu", pos.branchId, channel],
    queryFn: () => getBranchMenu(pos.branchId, channel),
    staleTime: 5 * 60_000,
  });

  const menu = useMemo(() => (menuQuery.data ? buildMenuView(menuQuery.data, language, { includeUnavailable: true }) : null), [menuQuery.data, language]);
  const currency = menuQuery.data?.currency_code ?? order?.currency_code ?? "JOD";

  const allItems = useMemo(() => {
    const seen = new Map<string, ItemView>();

    for (const section of menu?.sections ?? []) {
      for (const item of section.items) {
        if (!seen.has(item.id)) seen.set(item.id, item);
      }
    }

    return seen;
  }, [menu]);

  const images = useMemo(() => new Map([...allItems.values()].map((item) => [item.id, mediaUrl(item.imageUrl)])), [allItems]);

  /*
   * W2 §8: pinned, best sellers and recent —
   * the first tab ("Quick picks"). Items come
   * from the loaded menu by id.
   */
  const favoritesKey = useMemo(() => ["pos", "favorites", pos.branchId, channel] as const, [pos.branchId, channel]);
  const favoritesQuery = useQuery({
    queryKey: favoritesKey,
    queryFn: () => getFavorites(pos.branchId, channel),
    staleTime: 2 * 60_000,
  });
  const pinnedIds = useMemo(() => new Set((favoritesQuery.data?.pinned ?? []).map((row) => row.id)), [favoritesQuery.data]);

  const search = pos.menuSearch.trim().toLowerCase();
  const matches = useCallback((item: ItemView) => !search || item.name.toLowerCase().includes(search) || item.description.toLowerCase().includes(search), [search]);
  const pick = useCallback((rows: readonly { id: string }[] | undefined) => (rows ?? []).flatMap((row) => allItems.get(row.id) ?? []).filter(matches), [allItems, matches]);

  const quickGroups = useMemo(
    () =>
      [
        { key: "pinned", items: pick(favoritesQuery.data?.pinned) },
        { key: "best", items: pick(favoritesQuery.data?.best_sellers) },
        { key: "recent", items: pick(favoritesQuery.data?.recent) },
      ].filter((group) => group.items.length > 0),
    [favoritesQuery.data, pick],
  );

  const visible = useMemo(() => {
    const source = sectionId === "all" || sectionId === "quick" ? [...allItems.values()] : (menu?.sections.find((row) => row.id === sectionId)?.items ?? []);

    return source.filter(matches);
  }, [allItems, menu, sectionId, matches]);

  const togglePin = useCallback(
    async (item: ItemView) => {
      if (needsServer()) return;

      const pinned = pinnedIds.has(item.id);
      const before = queryClient.getQueryData<FavoritesReply>(favoritesKey);

      if (before) {
        queryClient.setQueryData<FavoritesReply>(favoritesKey, { ...before, pinned: pinned ? before.pinned.filter((row) => row.id !== item.id) : [...before.pinned, { id: item.id, name: item.name }] });
      }

      try {
        await (pinned ? unpinFavorite(pos.branchId, item.id) : pinFavorite(pos.branchId, item.id));
        toast.success(pinned ? t("favorites.unpinned", { name: item.name }) : t("favorites.pinnedToast", { name: item.name }));
      } catch (error) {
        if (before) queryClient.setQueryData(favoritesKey, before);
        showError(error);
      } finally {
        void queryClient.invalidateQueries({ queryKey: favoritesKey });
      }
    },
    [pinnedIds, queryClient, favoritesKey, pos.branchId, t],
  );

  /*
   * Undo countdown (addendum §1): the button
   * leaves after 10 s.
   */
  const undoMs = undoLeft(undoAt, now);

  useEffect(() => {
    if (undoAt === null) return;

    const timer = window.setInterval(() => {
      setNow(Date.now());

      if (Date.now() - undoAt > 10_000) setUndoAt(null);
    }, 500);

    return () => window.clearInterval(timer);
  }, [undoAt]);

  /*
   * The order to add to: the open one, or a
   * new one (dine-in needs a table first).
   */
  const ensureOrder = useCallback(async (): Promise<OrderDetail | null> => {
    if (order) {
      if (!isEditable(order.status)) {
        toast.warning(order.status === "parked" ? t("order.resumeFirst") : t("order.notEditable"));
        return null;
      }

      return order;
    }

    if (pos.draft.type === "dine_in" && !pos.draft.tableId) {
      toast.info(t("panel.chooseTable"));
      pos.setView("floor");
      return null;
    }

    const created = await smartCreateOrder(
      { terminal_id: pos.terminal.id, order_type: pos.draft.type, table_id: pos.draft.tableId ?? undefined, guests: pos.draft.guests ?? undefined },
      { tableCode: pos.draft.tableCode, currency, userId: pos.operator.userId, branchId: pos.branchId },
    );

    current.apply(created);
    pos.openOrder(created.id);

    return created;
  }, [order, pos, t, currency, current]);

  const addItem = useCallback(
    async (item: ItemView, selection: Selection, quantity: number, extra: { notes?: string; course?: number; openPrice?: bigint | null } = {}) => {
      try {
        const target = await ensureOrder();

        if (!target) return;

        const groups = groupsOf(item, selection);
        const picked = pickedOptions(groups, selection);
        const body: NewLine = {
          item_id: item.id,
          quantity,
          modifiers: picked.length ? picked.map((option) => ({ group_id: option.groupId, option_id: option.optionId })) : undefined,
          notes: extra.notes || undefined,
          course: extra.course && extra.course !== 1 ? extra.course : undefined,
          open_price: item.isOpenPrice && extra.openPrice ? Number(milliToString(extra.openPrice)) : undefined,
        };

        /*
         * Menu prices are ten-thousandths; ours
         * thousandths.
         */
        const unitMilli = item.isOpenPrice ? (extra.openPrice ?? 0n) : (item.price ?? 0n) / 10n;

        await current.run(`add:${item.id}`, () =>
          smartAddLine(target, body, {
            name: item.name,
            unitPrice: milliToString(unitMilli),
            modifiers: picked.map((option) => ({ group_id: option.groupId, option_id: option.optionId, name: option.name, price_delta: milliToString(option.delta / 10n) })),
          }),
        );
      } catch (error) {
        showError(error);
      }
    },
    [ensureOrder, current],
  );

  /*
   * "+" on a card: straight in when nothing
   * must be chosen; else the item sheet.
   */
  const quickAdd = (item: ItemView) => {
    const selection = defaultSelection(item);

    if (item.isOpenPrice || selectionProblems(groupsOf(item, selection), selection).length) {
      setSheet({ kind: "item", item });
      return;
    }

    void addItem(item, selection, 1);
  };

  /*
   * W2 §9: a quick code from the top bar → the
   * item (straight in, or its sheet when
   * something must be chosen).
   */
  const quickAddRef = useRef(quickAdd);
  const handledPlu = useRef(0);

  useEffect(() => {
    quickAddRef.current = quickAdd;
  });

  const plu = pos.plu;
  const menuReady = Boolean(menu);
  const { consumePlu, branchId } = pos;

  useEffect(() => {
    if (!plu || !menuReady || handledPlu.current === plu.seq) return;

    handledPlu.current = plu.seq;
    consumePlu(plu.seq);

    if (needsServer()) return;

    lookupPlu(branchId, channel, plu.code)
      .then((reply) => {
        const item = allItems.get(reply.item.id);

        if (!item || !item.available) {
          toast.warning(t("plu.unavailable", { code: plu.code }));
          return;
        }

        quickAddRef.current(item);
      })
      .catch((error) => {
        if (errorCode(error) === "POS_PLU_NOT_FOUND") {
          toast.warning(t("plu.notFound", { code: plu.code }));
          return;
        }

        showError(error);
      });
  }, [plu, menuReady, consumePlu, branchId, channel, allItems, t]);

  const changeQuantity = useCallback(
    (line: OrderLine, delta: number) => {
      if (!order) return;

      const next = Number.isFinite(delta) ? Math.max(0, Math.round((Number(line.quantity) + delta) * 1000) / 1000) : 0;

      void current.run(`qty:${line.id}`, () => smartSetQuantity(order, line, next));
    },
    [order, current],
  );

  const pendingByItem = useMemo(() => {
    const map = new Map<string, OrderLine[]>();

    for (const line of order ? activeLines(order) : []) {
      if (line.kitchen_status !== "pending") continue;

      map.set(line.item_id, [...(map.get(line.item_id) ?? []), line]);
    }

    return map;
  }, [order]);

  const ctl: OrderControls = {
    order,
    payments: current.payments,
    busy: current.busy,
    lockedByOther: current.lockedByOther,
    open: setSheet,
    run: current.run,
    apply: current.apply,
    setPayments: current.setPayments,
    refetchPayments: () => void current.refetchPayments(),
    markUndoable: () => {
      setUndoAt(Date.now());
      setNow(Date.now());
    },
    changeQuantity,
    items: allItems,
    currency,
  };

  const onUndo = () => {
    if (!order) return;

    setUndoAt(null);
    void current.run("undo", () => undoLast(order.id), { onResult: () => toast.success(t("panel.undone")) });
  };

  const customerQuery = useQuery({
    queryKey: ["pos", "customers", "one", order?.customer_id ?? null],
    queryFn: () => getCustomer(order!.customer_id!),
    enabled: Boolean(order?.customer_id),
    staleTime: 5 * 60_000,
  });

  const lineCount = order ? activeLines(order).length : 0;
  const due = order ? amountDue(order) : null;
  const panel = <OrderPanel ctl={ctl} images={images} undoLeftMs={undoMs} onUndo={onUndo} customerName={customerQuery.data?.name ?? null} />;

  /*
   * The item cards (menu tab or quick picks).
   */
  const grid = (items: readonly ItemView[]) => (
    <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {items.map((item) => {
        const lines = pendingByItem.get(item.id) ?? [];
        const inCart = lines.reduce((sum, line) => sum + Number(line.quantity), 0);
        const last = lines[lines.length - 1];

        return (
          <li key={item.id}>
            <ItemCard
              item={item}
              image={images.get(item.id) ?? null}
              price={item.isOpenPrice ? t("menu.openPrice") : formatMenuPrice(item.price, currency, language)}
              inCart={inCart}
              busy={current.busy === `add:${item.id}` || (last ? current.busy === `qty:${last.id}` : false)}
              onOpen={() => item.available && setSheet({ kind: "item", item })}
              onAdd={() => item.available && quickAdd(item)}
              onMinus={() => last && changeQuantity(last, -1)}
              onPlus={() => (last && !last.modifiers.length ? changeQuantity(last, 1) : quickAdd(item))}
              pinned={pinnedIds.has(item.id)}
              onTogglePin={() => void togglePin(item)}
              t={t}
            />
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="flex h-[calc(100dvh-8.5rem)] min-h-0 md:h-[calc(100dvh-9rem)]">
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4">
          {/* Category cards */}
          <div className="flex gap-3 overflow-x-auto pb-1" role="tablist" aria-label={t("menu.categories")}>
            <CategoryCard selected={sectionId === "quick"} name={t("favorites.tab")} count={null} icon={<Sparkles aria-hidden="true" className="size-6" />} image={null} onClick={() => setSectionId("quick")} />
            <CategoryCard selected={sectionId === "all"} name={t("menu.all")} count={allItems.size} image={null} onClick={() => setSectionId("all")} />
            {Boolean(menu?.combos.length) && <CategoryCard selected={sectionId === "combos"} name={t("combos.tab")} count={null} icon={<Layers aria-hidden="true" className="size-6" />} image={null} onClick={() => setSectionId("combos")} />}
            {(menu?.sections ?? []).map((section) => (
              <CategoryCard
                key={section.id}
                selected={sectionId === section.id}
                name={section.parentName ? `${section.parentName} · ${section.name}` : section.name}
                count={section.items.length}
                image={mediaUrl(section.imageUrl)}
                onClick={() => setSectionId(section.id)}
              />
            ))}
          </div>

          {/* Items */}
          {menuQuery.isLoading ? (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {Array.from({ length: 8 }, (_, index) => (
                <Skeleton key={index} className="h-60 rounded-2xl" />
              ))}
            </div>
          ) : sectionId === "combos" ? (
            <PosCombos combos={menu?.combos ?? []} currency={currency} search={pos.menuSearch} />
          ) : sectionId === "quick" ? (
            quickGroups.length === 0 ? (
              <div className="rounded-2xl border border-border bg-surface py-10">
                <EmptyState icon={<Star aria-hidden="true" className="size-6" />} title={favoritesQuery.isLoading ? t("favorites.loading") : t("favorites.empty")} description={t("favorites.emptyHint")} />
              </div>
            ) : (
              <div className="space-y-6">
                {quickGroups.map((group) => (
                  <section key={group.key} className="space-y-3">
                    <h2 className="type-section-title text-fg">{t(`favorites.${group.key}`)}</h2>
                    {grid(group.items)}
                  </section>
                ))}
              </div>
            )
          ) : visible.length === 0 ? (
            <div className="rounded-2xl border border-border bg-surface py-10">
              <EmptyState icon={<UtensilsCrossed aria-hidden="true" className="size-6" />} title={menuQuery.isError && !menu ? t("menu.loadFailed") : t("menu.noItems")} />
            </div>
          ) : (
            grid(visible)
          )}
        </div>

        <OpenOrdersStrip />
      </div>

      {/* Order panel: end side on large screens */}
      <aside className="hidden w-[24rem] shrink-0 border-s border-border lg:block">{panel}</aside>

      {/* Phone / small tablet: floating cart */}
      <button
        type="button"
        onClick={() => setCartOpen(true)}
        className="fixed bottom-20 end-4 z-20 inline-flex min-h-14 items-center gap-3 rounded-full bg-action-primary px-5 text-action-primary-fg shadow-lg lg:hidden"
      >
        <ShoppingCart aria-hidden="true" className="size-5" />
        <span className="type-label">{t("panel.cartCount", { count: lineCount })}</span>
        {due && (
          <span className="type-label font-bold" dir="ltr">
            {formatMoney(due, currency, language)}
          </span>
        )}
      </button>
      <Sheet open={cartOpen} onOpenChange={setCartOpen}>
        <SheetContent size="md" title={t("panel.title")} closeLabel={t("common.close")} className="lg:hidden">
          <div className="min-h-0 flex-1">{panel}</div>
        </SheetContent>
      </Sheet>

      {sheet?.kind === "item" ? (
        <ItemSheet
          item={sheet.item}
          currency={currency}
          onClose={() => setSheet(null)}
          onAdd={(selection, quantity, extra) => {
            setSheet(null);
            void addItem(sheet.item, selection, quantity, extra);
          }}
        />
      ) : (
        <OrderSheets sheet={sheet} ctl={ctl} onRefresh={() => void queryClient.invalidateQueries({ queryKey: ["pos", "order", pos.orderId] })} />
      )}
    </div>
  );
}

function CategoryCard({ selected, name, count, image, icon, onClick }: { selected: boolean; name: string; count: number | null; image: string | null; icon?: ReactNode; onClick: () => void }) {
  const { t } = useTranslation("pos/pos");

  return (
    <button
      type="button"
      role="tab"
      aria-selected={selected}
      onClick={onClick}
      className={`flex w-32 shrink-0 flex-col items-center gap-2 rounded-2xl border-2 p-3 text-center shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
        selected ? "border-brand-primary bg-brand-soft" : "border-transparent bg-surface hover:bg-surface-muted"
      }`}
    >
      <span className="flex size-14 items-center justify-center overflow-hidden rounded-full bg-surface-muted text-brand-primary">
        {image ? <img src={image} alt="" className="size-full object-cover" /> : icon ? icon : count && name ? <Coffee aria-hidden="true" className="size-6" /> : <LayoutGrid aria-hidden="true" className="size-6" />}
      </span>
      <span className="line-clamp-2 type-body-sm font-semibold text-fg">{name}</span>
      {count !== null && <span className="type-caption text-fg-secondary">{t("menu.itemCount", { count })}</span>}
    </button>
  );
}

function ItemCard({
  item,
  image,
  price,
  inCart,
  busy,
  onOpen,
  onAdd,
  onMinus,
  onPlus,
  pinned,
  onTogglePin,
  t,
}: {
  item: ItemView;
  image: string | null;
  price: string;
  inCart: number;
  busy: boolean;
  onOpen: () => void;
  onAdd: () => void;
  onMinus: () => void;
  onPlus: () => void;
  pinned: boolean;
  onTogglePin: () => void;
  t: (key: string, options?: Record<string, unknown>) => string;
}) {
  const unavailable = !item.available;

  return (
    <div
      className={`relative flex h-full flex-col gap-3 rounded-2xl border-2 bg-surface p-3 shadow-sm transition-colors ${inCart ? "border-brand-primary" : "border-transparent"} ${unavailable ? "opacity-60 grayscale" : ""}`}
    >
      <button type="button" onClick={onOpen} disabled={unavailable} className="relative aspect-square w-full overflow-hidden rounded-xl bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
        {image ? <img src={image} alt="" loading="lazy" className="size-full object-cover" /> : <UtensilsCrossed aria-hidden="true" className="absolute inset-0 m-auto size-10 text-fg-muted" />}
        {unavailable && (
          <span className="absolute start-2 top-2">
            <Badge variant="danger">{t("menu.unavailable")}</Badge>
          </span>
        )}
        {item.badge && !unavailable && (
          <span className="absolute start-2 top-2">
            <Badge variant="primary">{item.badge}</Badge>
          </span>
        )}
      </button>
      {/* W2 §8: pin to / unpin from Quick picks */}
      <button
        type="button"
        onClick={onTogglePin}
        aria-pressed={pinned}
        aria-label={pinned ? t("favorites.unpin", { name: item.name }) : t("favorites.pin", { name: item.name })}
        className={`absolute end-5 top-5 flex size-9 items-center justify-center rounded-full shadow-sm backdrop-blur transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring ${
          pinned ? "bg-warning/15 text-warning ring-1 ring-warning/40" : "bg-surface/85 text-fg-secondary hover:text-fg"
        }`}
      >
        <Star aria-hidden="true" className={`size-4 ${pinned ? "fill-current" : ""}`} />
      </button>
      <button type="button" onClick={onOpen} disabled={unavailable} className="line-clamp-2 min-h-10 text-start type-body-sm font-semibold text-fg">
        {item.name}
      </button>
      <div className="mt-auto flex items-center justify-between gap-2">
        <span className="type-body font-bold text-brand-primary" dir="ltr">
          {price}
        </span>
        {inCart > 0 ? (
          <div className="flex items-center gap-1 rounded-full bg-brand-soft p-1">
            <button type="button" disabled={busy} onClick={onMinus} aria-label={t("common.decrease")} className="flex size-9 items-center justify-center rounded-full bg-surface text-fg shadow-sm disabled:opacity-50">
              <Minus aria-hidden="true" className="size-4" />
            </button>
            <span className="min-w-6 text-center type-label font-bold text-fg">{formatQuantity(String(inCart))}</span>
            <button type="button" disabled={busy} onClick={onPlus} aria-label={t("common.increase")} className="flex size-9 items-center justify-center rounded-full bg-action-primary text-action-primary-fg shadow-sm disabled:opacity-50">
              <Plus aria-hidden="true" className="size-4" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={unavailable || busy}
            onClick={onAdd}
            aria-label={t("menu.add", { name: item.name })}
            className="flex size-11 items-center justify-center rounded-full bg-action-primary text-action-primary-fg shadow-sm transition-colors hover:bg-action-primary-hover disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-5" />
          </button>
        )}
      </div>
    </div>
  );
}

/*
 * Open orders and tables at a glance.
 */
function OpenOrdersStrip() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const orders = useOrdersList();
  const sync = useSync();
  const open = (orders.data ?? []).filter((row) => isActiveOrder(row.status)).slice(0, 30);
  const locals = sync.localOrders;

  if (!open.length && !locals.length) {
    return null;
  }

  return (
    <div className="flex gap-2 overflow-x-auto border-t border-border bg-surface px-4 py-2">
      {locals.map((row) => (
        <StripChip key={row.id} active={pos.orderId === row.id} code={`#${row.label}`} title={t("offline.orderLabel", { no: row.label })} status={t("offline.notSynced")} tone="warning" onClick={() => pos.openOrder(row.id)} />
      ))}
      {open.map((row: OrderRow) => (
        <StripChip
          key={row.id}
          active={pos.orderId === row.id}
          code={`#${row.daily_no}`}
          title={t(`orderType.${row.order_type}`, { defaultValue: "" })}
          status={t(`orderStatus.${row.status}`)}
          tone={row.status === "ready" ? "success" : row.status === "parked" ? "warning" : "info"}
          onClick={() => pos.openOrder(row.id)}
        />
      ))}
    </div>
  );
}

function StripChip({ active, code, title, status, tone, onClick }: { active: boolean; code: string; title: string; status: string; tone: "success" | "warning" | "info"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex min-h-12 shrink-0 items-center gap-2 rounded-full border-2 py-1 pe-3 ps-1 transition-colors ${active ? "border-brand-primary bg-brand-soft" : "border-border bg-surface hover:bg-surface-muted"}`}
    >
      <span className="flex size-9 items-center justify-center rounded-full bg-surface-muted type-caption font-bold text-fg">{code}</span>
      <span className="flex flex-col items-start">
        <span className="type-caption font-medium text-fg">{title}</span>
        <Badge variant={tone}>{status}</Badge>
      </span>
    </button>
  );
}

