import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  CalendarDays,
  Gift,
  Heart,
  Loader2,
  LogOut,
  MapPin,
  Pencil,
  Receipt,
  RotateCcw,
  Star,
  Trash2,
  UserRound,
  Wallet,
} from "lucide-react";

import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import {
  BottomSheet,
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  directSession,
} from "../guest-api";

import {
  MEDIA_BASE,
} from "../guest-text";

import {
  AddressForm,
} from "./AddressForm";

import {
  setCart,
} from "./cart-store";

import {
  SignIn,
} from "./SignIn";

import {
  addAddress,
  defaultAddress,
  deleteAddress,
  editAddress,
  myAddresses,
  myFavorites,
  myLoyalty,
  myOrders,
  myProfile,
  myReservations,
  removeFavorite,
  reorder,
  saveProfile,
} from "./store-api";

import {
  addressText,
  type Favorite,
  type Loyalty,
  type MyReservation,
  type Profile,
  type ReorderReport,
  type SavedAddress,
  type StoreOrder,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  rememberedBranch,
  useSession,
  useStoreMenu,
} from "./store-hooks";

import {
  fieldClass,
  Notice,
  primaryClass,
  Section,
  Skeleton,
  softClass,
  StoreShell,
} from "./store-ui";

const TABS = ["orders", "addresses", "favorites", "rewards", "bookings", "profile"] as const;

type Tab = (typeof TABS)[number];

const TAB_ICON = { orders: Receipt, addresses: MapPin, favorites: Heart, rewards: Gift, bookings: CalendarDays, profile: UserRound } as const;

/*
 * ==========================================
 * MY ACCOUNT — /order/account (C1 §6)
 * ==========================================
 *
 * Signed in by phone code. Orders (with "order
 * again"), saved addresses (each pinned on the
 * map), favorites, points and wallet, table
 * bookings and the profile.
 */
export function AccountPage() {
  const { t } = useStoreText();
  const session = useSession();
  const branch = rememberedBranch();
  const { menu, branding } = useStoreMenu(branch);
  const [params, setParams] = useSearchParams();
  const tab: Tab = (TABS as readonly string[]).includes(params.get("tab") ?? "") ? (params.get("tab") as Tab) : "orders";
  const name = menu?.restaurant_name ?? "";
  const back = branch ? `/order/${encodeURIComponent(branch)}` : "/order";

  if (session?.kind !== "customer") {
    return (
      <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={name} title={t("account.title")} back={back}>
        <Section title={t("account.signInTitle")}>
          <SignIn />
        </Section>
      </StoreShell>
    );
  }

  return (
    <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={name} title={t("account.title")} back={back}>
      <div className="flex items-center justify-between gap-3">
        <h1 className="min-w-0 truncate text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>
          {session.customer?.name ? t("account.hello", { name: session.customer.name }) : t("account.title")}
        </h1>
        <button type="button" onClick={() => void directSession.logout()} className={softClass}>
          <LogOut aria-hidden="true" className="size-4" />
          {t("account.signOut")}
        </button>
      </div>

      <nav className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" aria-label={t("account.title")}>
        {TABS.map((name) => {
          const Icon = TAB_ICON[name];

          return (
            <button
              key={name}
              type="button"
              aria-pressed={tab === name}
              onClick={() => setParams({ tab: name }, { replace: true })}
              className={`inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full px-4 text-sm font-semibold ${tab === name ? "bg-(--mr-primary) text-(--mr-on-primary)" : "ring-1 ring-(--mr-border)"}`}
            >
              <Icon aria-hidden="true" className="size-4" />
              {t(`account.tab.${name}`)}
            </button>
          );
        })}
      </nav>

      {tab === "orders" && <OrdersTab />}
      {tab === "addresses" && <AddressesTab />}
      {tab === "favorites" && <FavoritesTab branchCode={branch} currency={menu?.branch.currency ?? "JOD"} />}
      {tab === "rewards" && <RewardsTab currency={menu?.branch.currency ?? "JOD"} />}
      {tab === "bookings" && <BookingsTab branchCode={branch} />}
      {tab === "profile" && <ProfileTab />}
    </StoreShell>
  );
}

function ListSkeleton() {
  return (
    <div className="space-y-3">
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </div>
  );
}

function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-(--mr-r) bg-(--mr-surface) p-8 text-center ring-1 ring-(--mr-border)">
      <p className="text-(--mr-muted)">{text}</p>
      {action}
    </div>
  );
}

// ---------- orders + order again ----------
function OrdersTab() {
  const { t, language, problem, money } = useStoreText();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<StoreOrder[] | null>(null);
  const [total, setTotal] = useState(0);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [report, setReport] = useState<{ report: ReorderReport; branch: string | null; currency: string } | null>(null);

  useEffect(() => {
    let stop = false;

    myOrders(page)
      .then((next) => {
        if (stop) return;

        setRows((current) => (page === 1 ? next.items : [...(current ?? []), ...next.items]));
        setTotal(next.total);
      })
      .catch((error) => !stop && setFailure(problem(error)));

    return () => {
      stop = true;
    };
  }, [page, problem]);

  const again = async (order: StoreOrder) => {
    setBusy(order.id);
    setFailure(null);

    try {
      const result = await reorder(order.id, order.currency);

      if (result.cart) setCart(result.cart);

      const branch = result.cart?.branchCode ?? order.branch?.code ?? null;

      if (!result.report.skipped.length && !result.report.priceChanged.length && branch) navigate(`/order/${encodeURIComponent(branch)}/cart`);
      else setReport({ report: result.report, branch, currency: order.currency });
    } catch (error) {
      setFailure(problem(error));
    } finally {
      setBusy(null);
    }
  };

  if (!rows) return failure ? <Notice tone="error">{failure}</Notice> : <ListSkeleton />;

  if (!rows.length) return <Empty text={t("account.noOrders")} action={<Link to="/order" className={softClass}>{t("account.startOrder")}</Link>} />;

  return (
    <div className="space-y-3">
      {failure && <Notice tone="error">{failure}</Notice>}
      <ul className="space-y-3">
        {rows.map((order) => (
          <li key={order.id} className="rounded-(--mr-r) bg-(--mr-surface) p-4 ring-1 ring-(--mr-border)">
            <Link to={`/order/orders/${encodeURIComponent(order.id)}`} className="block space-y-1">
              <span className="flex items-center justify-between gap-2">
                <span className="font-bold">{t("order.number", { number: order.orderNo })}</span>
                <span className="tabular-nums font-bold">{money(order.total, order.currency)}</span>
              </span>
              <span className="block text-sm text-(--mr-muted)">
                {[order.createdAt ? new Date(order.createdAt).toLocaleDateString(language, { day: "numeric", month: "short", year: "numeric" }) : null, order.branch?.name, t(`status.${order.status}`)].filter(Boolean).join(" · ")}
              </span>
            </Link>
            <button type="button" disabled={busy !== null} onClick={() => void again(order)} className={`${softClass} mt-3`}>
              {busy === order.id ? <Loader2 aria-hidden="true" className="size-4 animate-spin" /> : <RotateCcw aria-hidden="true" className="size-4" />}
              {t("account.reorder")}
            </button>
          </li>
        ))}
      </ul>
      {rows.length < total && (
        <button type="button" onClick={() => setPage((value) => value + 1)} className={`${softClass} w-full`}>
          {t("account.more")}
        </button>
      )}

      <BottomSheet open={report !== null} onClose={() => setReport(null)} label={t("reorder.title")}>
        {report && (
          <div className="space-y-3 px-5 pt-3 pb-6">
            <h2 className="text-xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("reorder.title")}</h2>
            {report.report.added > 0 && <p>{t("reorder.added", { count: report.report.added })}</p>}
            {report.report.skipped.length > 0 && <Notice tone="warn">{t("reorder.skipped", { count: report.report.skipped.length })}</Notice>}
            {report.report.priceChanged.length > 0 && (
              <Notice>
                <p className="font-semibold">{t("reorder.priceChanged")}</p>
                <ul className="mt-1 space-y-0.5">
                  {report.report.priceChanged.map((row) => (
                    <li key={row.itemId}>{t("reorder.priceRow", { name: row.name, from: money(row.oldPrice, report.currency), to: money(row.newPrice, report.currency) })}</li>
                  ))}
                </ul>
              </Notice>
            )}
            {report.branch && report.report.added > 0 ? (
              <Link to={`/order/${encodeURIComponent(report.branch)}/cart`} className={primaryClass}>{t("reorder.goToCart")}</Link>
            ) : (
              <button type="button" onClick={() => setReport(null)} className={primaryClass}>{t("common.close")}</button>
            )}
          </div>
        )}
      </BottomSheet>
    </div>
  );
}

// ---------- addresses ----------
function AddressesTab() {
  const { t, problem } = useStoreText();
  const [rows, setRows] = useState<SavedAddress[] | null>(null);
  const [editing, setEditing] = useState<SavedAddress | "new" | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<string | null>(null);

  const load = useCallback(() => myAddresses().then(setRows).catch((error) => setFailure(problem(error))), [problem]);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (call: () => Promise<unknown>) => {
    setBusy(true);
    setFailure(null);

    try {
      await call();
      await load();

      return true;
    } catch (error) {
      setFailure(problem(error));

      return false;
    } finally {
      setBusy(false);
    }
  };

  if (editing) {
    return (
      <Section title={editing === "new" ? t("address.new") : t("address.edit")}>
        <AddressForm
          initial={editing === "new" ? null : editing}
          busy={busy}
          error={failure}
          submitLabel={t("common.save")}
          onCancel={() => setEditing(null)}
          onSubmit={(address) => void act(() => (editing === "new" ? addAddress(address) : editAddress(editing.id, address))).then((ok) => ok && setEditing(null))}
        />
      </Section>
    );
  }

  if (!rows) return failure ? <Notice tone="error">{failure}</Notice> : <ListSkeleton />;

  return (
    <div className="space-y-3">
      {failure && <Notice tone="error">{failure}</Notice>}
      {rows.length === 0 ? (
        <Empty text={t("account.noAddresses")} />
      ) : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="space-y-2 rounded-(--mr-r) bg-(--mr-surface) p-4 ring-1 ring-(--mr-border)">
              <div className="flex items-start gap-3">
                <MapPin aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-(--mr-primary-text)" />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">
                    {row.label || t("address.saved")}
                    {row.isDefault && <span className="ms-2 rounded-full bg-(--mr-primary-soft) px-2 py-0.5 text-xs text-(--mr-primary-text)">{t("address.default")}</span>}
                  </p>
                  <p className="text-sm text-(--mr-muted)">{addressText(row)}</p>
                </div>
              </div>
              {confirming === row.id ? (
                <Notice
                  tone="warn"
                  action={
                    <div className="flex gap-2">
                      <button type="button" disabled={busy} onClick={() => void act(() => deleteAddress(row.id)).then(() => setConfirming(null))} className="inline-flex h-11 items-center rounded-full bg-red-700 px-4 text-sm font-bold text-white disabled:opacity-50">{t("common.delete")}</button>
                      <button type="button" onClick={() => setConfirming(null)} className={softClass}>{t("common.cancel")}</button>
                    </div>
                  }
                >
                  {t("address.deleteSure")}
                </Notice>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {!row.isDefault && (
                    <button type="button" disabled={busy} onClick={() => void act(() => defaultAddress(row.id))} className={softClass}>
                      <Star aria-hidden="true" className="size-4" />
                      {t("address.makeDefault")}
                    </button>
                  )}
                  <button type="button" disabled={busy} onClick={() => { setFailure(null); setEditing(row); }} className={softClass}>
                    <Pencil aria-hidden="true" className="size-4" />
                    {t("common.edit")}
                  </button>
                  <button type="button" disabled={busy} onClick={() => setConfirming(row.id)} className={softClass} aria-label={t("address.delete", { name: row.label || addressText(row) })}>
                    <Trash2 aria-hidden="true" className="size-4" />
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <button type="button" onClick={() => { setFailure(null); setEditing("new"); }} className={primaryClass}>{t("address.new")}</button>
    </div>
  );
}

// ---------- favorites ----------
function FavoritesTab({ branchCode, currency }: { branchCode: string | null; currency: string }) {
  const { t, problem, money, menuT } = useStoreText();
  const [rows, setRows] = useState<Favorite[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    myFavorites(branchCode)
      .then((next) => !stop && setRows(next))
      .catch((error) => !stop && setFailure(problem(error)));

    return () => {
      stop = true;
    };
  }, [branchCode, problem]);

  const remove = async (itemId: string) => {
    const before = rows;

    setRows((current) => current?.filter((row) => row.itemId !== itemId) ?? null);

    try {
      await removeFavorite(itemId);
    } catch (error) {
      setRows(before);
      setFailure(problem(error));
    }
  };

  if (!rows) return failure ? <Notice tone="error">{failure}</Notice> : <ListSkeleton />;

  if (!rows.length) return <Empty text={t("account.noFavorites")} action={branchCode ? <Link to={`/order/${encodeURIComponent(branchCode)}`} className={softClass}>{t("cart.browse")}</Link> : undefined} />;

  return (
    <div className="space-y-3">
      {failure && <Notice tone="error">{failure}</Notice>}
      <ul className="space-y-2">
        {rows.map((row) => {
          const picture = mediaUrl(row.imageUrl, MEDIA_BASE);

          return (
            <li key={row.itemId} className={`flex items-center gap-3 rounded-(--mr-r) bg-(--mr-surface) p-3 ring-1 ring-(--mr-border) ${row.available ? "" : "opacity-70"}`}>
              {picture ? <img src={picture} alt="" className="size-14 shrink-0 rounded-xl object-cover" /> : null}
              <span className="min-w-0 flex-1">
                <span className="block font-semibold">{row.name}</span>
                <span className="block text-sm text-(--mr-muted)">
                  {row.available ? (row.price !== null ? money(row.price, currency) : "") : menuT(`reason.${row.reason ?? "unavailable"}`, { defaultValue: menuT("reason.unavailable") })}
                </span>
              </span>
              <button type="button" onClick={() => void remove(row.itemId)} aria-label={t("fav.remove", { name: row.name })} className="flex size-11 items-center justify-center rounded-full">
                <Heart aria-hidden="true" className="size-5 fill-(--mr-primary) text-(--mr-primary)" />
              </button>
            </li>
          );
        })}
      </ul>
      {branchCode && <Link to={`/order/${encodeURIComponent(branchCode)}`} className={`${softClass} w-full`}>{t("cart.browse")}</Link>}
    </div>
  );
}

// ---------- points + wallet ----------
function RewardsTab({ currency }: { currency: string }) {
  const { t, problem, money } = useStoreText();
  const [data, setData] = useState<Loyalty | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    myLoyalty()
      .then((next) => !stop && setData(next))
      .catch((error) => !stop && setFailure(problem(error)));

    return () => {
      stop = true;
    };
  }, [problem]);

  if (!data) return failure ? <Notice tone="error">{failure}</Notice> : <ListSkeleton />;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1 rounded-(--mr-r) bg-(--mr-primary) p-5 text-(--mr-on-primary)">
        <Gift aria-hidden="true" className="size-6" />
        <p className="text-sm opacity-90">{t("rewards.points")}</p>
        <p className="text-3xl font-extrabold tabular-nums">{data.points ?? 0}</p>
        {data.tier && <p className="text-sm">{t("rewards.tier", { tier: data.tier })}</p>}
        {data.expiringSoon ? <p className="text-xs opacity-90">{t("rewards.expiring", { count: data.expiringSoon })}</p> : null}
      </div>
      <div className="space-y-1 rounded-(--mr-r) bg-(--mr-surface) p-5 ring-1 ring-(--mr-border)">
        <Wallet aria-hidden="true" className="size-6 text-(--mr-primary-text)" />
        <p className="text-sm text-(--mr-muted)">{t("rewards.wallet")}</p>
        <p className="text-3xl font-extrabold tabular-nums">{money(data.wallet ?? "0", currency)}</p>
      </div>
    </div>
  );
}

// ---------- table bookings ----------
function BookingsTab({ branchCode }: { branchCode: string | null }) {
  const { t, language, problem } = useStoreText();
  const [rows, setRows] = useState<MyReservation[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    myReservations()
      .then((next) => !stop && setRows(next))
      .catch((error) => !stop && setFailure(problem(error)));

    return () => {
      stop = true;
    };
  }, [problem]);

  const book = branchCode ? <Link to={`/r/${encodeURIComponent(branchCode)}`} className={softClass}>{t("account.bookTable")}</Link> : undefined;

  if (!rows) return failure ? <Notice tone="error">{failure}</Notice> : <ListSkeleton />;

  if (!rows.length) return <Empty text={t("account.noBookings")} action={book} />;

  return (
    <div className="space-y-3">
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.code || row.startsAt} className="flex items-center gap-3 rounded-(--mr-r) bg-(--mr-surface) p-4 ring-1 ring-(--mr-border)">
            <CalendarDays aria-hidden="true" className="size-6 shrink-0 text-(--mr-primary-text)" />
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{new Date(row.startsAt).toLocaleString(language, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}</span>
              <span className="block text-sm text-(--mr-muted)">
                {t("account.party", { count: row.partySize })} · {t(`booking.${row.status}`, { defaultValue: t("booking.unknown") })}
              </span>
            </span>
            {row.code && <bdi dir="ltr" className="rounded-full bg-(--mr-primary-soft) px-3 py-1 text-sm font-bold text-(--mr-primary-text)">{row.code}</bdi>}
          </li>
        ))}
      </ul>
      {book}
    </div>
  );
}

// ---------- profile ----------
function ProfileTab() {
  const { t, problem } = useStoreText();
  const [form, setForm] = useState<Profile | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  useEffect(() => {
    let stop = false;

    myProfile()
      .then((next) => !stop && setForm(next))
      .catch((error) => !stop && setNotice({ tone: "error", text: problem(error) }));

    return () => {
      stop = true;
    };
  }, [problem]);

  if (!form) return notice ? <Notice tone="error">{notice.text}</Notice> : <ListSkeleton />;

  const set = (key: keyof Profile, value: string) => setForm({ ...form, [key]: value });

  const save = async () => {
    setBusy(true);
    setNotice(null);

    try {
      setForm(await saveProfile({ name: form.name.trim(), ...(form.email.trim() ? { email: form.email.trim() } : {}), ...(form.dob ? { dob: form.dob } : {}), ...(form.gender ? { gender: form.gender } : {}) }));
      setNotice({ tone: "ok", text: t("profile.saved") });
    } catch (error) {
      setNotice({ tone: "error", text: problem(error) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title={t("account.tab.profile")}>
      <form className="space-y-3" onSubmit={(event) => { event.preventDefault(); void save(); }}>
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("profile.name")}</span>
          <input value={form.name} onChange={(event) => set("name", event.target.value)} required maxLength={100} autoComplete="name" className={fieldClass} />
        </label>
        {form.phone && (
          <div className="space-y-1">
            <span className="text-sm font-semibold">{t("profile.phone")}</span>
            <p className="h-12 rounded-2xl px-4 leading-[3rem] text-(--mr-muted) ring-1 ring-(--mr-border)"><bdi dir="ltr">{form.phone}</bdi></p>
          </div>
        )}
        <label className="block space-y-1">
          <span className="text-sm font-semibold">{t("profile.email")}</span>
          <input type="email" value={form.email} onChange={(event) => set("email", event.target.value)} dir="ltr" maxLength={150} autoComplete="email" className={fieldClass} />
        </label>
        <div className="grid grid-cols-2 gap-2">
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("profile.dob")}</span>
            <input type="date" value={form.dob} onChange={(event) => set("dob", event.target.value)} className={fieldClass} />
          </label>
          <label className="block space-y-1">
            <span className="text-sm font-semibold">{t("profile.gender")}</span>
            <select value={form.gender} onChange={(event) => set("gender", event.target.value)} className={fieldClass}>
              <option value="">{t("profile.genderNone")}</option>
              <option value="male">{t("profile.male")}</option>
              <option value="female">{t("profile.female")}</option>
            </select>
          </label>
        </div>
        {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
        <button type="submit" disabled={busy || !form.name.trim()} className={primaryClass}>
          {busy && <Loader2 aria-hidden="true" className="size-5 animate-spin" />}
          {t("common.save")}
        </button>
      </form>
    </Section>
  );
}
