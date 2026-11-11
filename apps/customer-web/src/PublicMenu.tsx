import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useParams,
  useSearchParams,
} from "react-router-dom";

import {
  brandingOf,
  guestError,
  publicMenu,
  type PublicMenu as PublicMenuData,
} from "./guest-api";

import {
  menuSource,
} from "./guest-logic";

import {
  useGuestText,
} from "./guest-text";

import {
  OrderingMenu,
} from "./ordering/OrderingMenu";

import {
  Loading,
  Message,
} from "./guest-ui";

/*
 * ==========================================
 * MENU ONLY — /m/:branchCode
 * ==========================================
 *
 * For a QR anywhere outside the tables (door,
 * window, social media): the menu to read, no
 * ordering and no waiter calls. Q1 §3: channel
 * qr_order, `?src=` counts the visit.
 */
export function PublicMenu() {
  const { branchCode = "" } = useParams();
  const [search] = useSearchParams();
  // Where the printed QR hangs (Q1 §3), for the visits report.
  const src = menuSource(search.get("src"));
  const { t } = useGuestText();
  const [data, setData] = useState<PublicMenuData | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    publicMenu(branchCode, src)
      .then((next) => !stop && setData(next))
      .catch((error) => !stop && setFailure(guestError(t, error)));

    return () => {
      stop = true;
    };
  }, [branchCode, src, t]);

  const branding = useMemo(() => brandingOf(data?.branding), [data?.branding]);

  if (failure) return <Message title={t("guest.cantOpen")} body={failure} />;

  if (!data) return <Loading />;

  return (
    <OrderingMenu mode="browse" branding={branding} menu={data.menu} restaurantName={data.restaurant_name} />
  );
}
