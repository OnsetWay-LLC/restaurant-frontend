import {
  useEffect,
  useState,
} from "react";

import {
  Bike,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Loader2,
  ShoppingBag,
  Store,
} from "lucide-react";

import {
  Link,
  Navigate,
  useSearchParams,
} from "react-router-dom";

import {
  locate,
  type LocateFailure,
} from "./geo";

import {
  branches as loadBranches,
  coverage as loadCoverage,
  nearestBranches,
} from "./store-api";

import {
  entryBranch,
  type BranchCard,
  type Coverage,
} from "./store-logic";

import {
  useStoreText,
} from "./store-text";

import {
  rememberedBranch,
  useStoreMenu,
} from "./store-hooks";

import {
  Notice,
  PageSkeleton,
  primaryClass,
  Skeleton,
  StoreShell,
} from "./store-ui";

/*
 * ==========================================
 * PICK A BRANCH — /order (C1 §3 #7–#9)
 * ==========================================
 *
 * /order goes straight into a store: the branch
 * the guest used last, else the first one (the
 * bar over the menu changes delivery / pickup
 * and the branch). This list stays for
 * /order?choose=1 and when the branches can't
 * load; no branch selling online → says so.
 */
export function BranchPicker() {
  const { t, dir, problem, money } = useStoreText();
  const { menu, branding } = useStoreMenu(null);
  const [list, setList] = useState<BranchCard[] | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [where, setWhere] = useState<LocateFailure | "error" | null>(null);
  const [cover, setCover] = useState<Coverage | null>(null);
  const last = rememberedBranch();
  const Chevron = dir === "rtl" ? ChevronLeft : ChevronRight;
  const [params] = useSearchParams();
  const choose = params.get("choose") === "1";

  useEffect(() => {
    let stop = false;

    loadBranches()
      .then((rows) => !stop && setList(rows))
      .catch((error) => !stop && setFailure(problem(error)));

    return () => {
      stop = true;
    };
  }, [problem]);

  const nearMe = async () => {
    setLocating(true);
    setWhere(null);

    try {
      const place = await locate();
      const [near, covered] = await Promise.all([nearestBranches(place.latitude, place.longitude), loadCoverage(place.latitude, place.longitude)]);

      if (near.branches.length) setList(near.branches);
      setCover(covered);
    } catch (error) {
      setWhere(error === "denied" || error === "unavailable" || error === "unsupported" || error === "insecure" ? error : "error");
    } finally {
      setLocating(false);
    }
  };

  const straightTo = !choose && list ? entryBranch(list, last) : null;

  if (straightTo) return <Navigate replace to={`/order/${encodeURIComponent(straightTo)}`} />;
  // no flash of the list on the way in
  if (!choose && list === null && !failure) return <PageSkeleton />;

  const currency = menu?.branch.currency ?? "JOD";
  const coverName = (code: string) => list?.find((row) => row.code === code)?.name ?? code;
  const distance = (meters: number | null) => (meters === null ? null : meters < 1000 ? t("branch.meters", { count: Math.round(meters) }) : t("branch.km", { value: (meters / 1000).toFixed(1) }));

  return (
    <StoreShell languages={menu?.menu.menu_languages} branding={branding} name={menu?.restaurant_name ?? ""} title={t("branch.title")}>
      <div className="space-y-1 text-center">
        <h1 className="text-2xl font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{t("branch.heading")}</h1>
        <p className="text-(--mr-muted)">{t("branch.hint")}</p>
      </div>

      <button type="button" onClick={() => void nearMe()} disabled={locating} className={primaryClass}>
        {locating ? <Loader2 aria-hidden="true" className="size-5 animate-spin" /> : <Crosshair aria-hidden="true" className="size-5" />}
        {t("branch.useLocation")}
      </button>
      {where && <Notice tone="warn">{t(where === "error" ? "branch.locateError" : `address.locate.${where}`)} {t("branch.pickBelow")}</Notice>}

      {cover && (cover.covered && cover.branch ? (
        <Notice
          tone="ok"
          action={<Link to={`/order/${encodeURIComponent(cover.branch.code)}`} className={`${primaryClass} h-12 text-base`}><Bike aria-hidden="true" className="size-5" />{t("branch.orderFrom", { name: coverName(cover.branch.code) })}</Link>}
        >
          <p className="font-semibold">{t("branch.weDeliver", { name: coverName(cover.branch.code) })}</p>
          <p>
            {[
              cover.branch.fee !== null ? t("branch.fee", { fee: money(cover.branch.fee, currency) }) : null,
              cover.branch.etaMinutes ? t("branch.eta", { count: cover.branch.etaMinutes }) : null,
              cover.branch.minOrder !== null && Number(cover.branch.minOrder) > 0 ? t("branch.minOrder", { amount: money(cover.branch.minOrder, currency) }) : null,
            ].filter(Boolean).join(" · ")}
          </p>
        </Notice>
      ) : (
        <Notice
          tone="warn"
          action={cover.pickup ? <Link to={`/order/${encodeURIComponent(cover.pickup.code)}`} className={`${primaryClass} h-12 text-base`}><ShoppingBag aria-hidden="true" className="size-5" />{t("branch.pickupFrom", { name: cover.pickup.name })}</Link> : undefined}
        >
          {cover.pickup ? t("branch.noDeliveryPickup", { name: cover.pickup.name }) : t("branch.noDelivery")}
        </Notice>
      ))}

      {failure && <Notice tone="error">{failure}</Notice>}

      {list === null && !failure ? (
        <div className="space-y-3">
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
          <Skeleton className="h-20" />
        </div>
      ) : list && list.length === 0 ? (
        <Notice>{t("branch.none")}</Notice>
      ) : (
        <ul className="space-y-3">
          {(list ?? []).map((row) => (
            <li key={row.code}>
              <Link to={`/order/${encodeURIComponent(row.code)}`} className="flex min-h-20 items-center gap-3 rounded-(--mr-r) bg-(--mr-surface) p-4 ring-1 ring-(--mr-border) transition hover:ring-(--mr-primary) active:scale-[0.99]">
                <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-(--mr-primary-soft) text-(--mr-primary-text)">
                  <Store aria-hidden="true" className="size-6" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold" style={{ fontFamily: "var(--mr-font-heading)" }}>{row.name}</span>
                  {(row.address || row.distanceM !== null) && <span className="block text-sm text-(--mr-muted)">{[distance(row.distanceM), row.address].filter(Boolean).join(" · ")}</span>}
                  {row.code === last && <span className="mt-1 inline-block rounded-full bg-(--mr-primary-soft) px-2 py-0.5 text-xs font-semibold text-(--mr-primary-text)">{t("branch.last")}</span>}
                </span>
                <Chevron aria-hidden="true" className="size-5 shrink-0 text-(--mr-muted)" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </StoreShell>
  );
}
