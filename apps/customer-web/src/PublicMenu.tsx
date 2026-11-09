import {
  useEffect,
  useMemo,
  useState,
} from "react";

import {
  useParams,
} from "react-router-dom";

import {
  DigitalMenu,
} from "@onsetway/menu-renderer";

import {
  brandingOf,
  guestError,
  publicMenu,
  type PublicMenu as PublicMenuData,
} from "./guest-api";

import {
  MEDIA_BASE,
  useGuestText,
} from "./guest-text";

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
 * ordering and no waiter calls.
 */
export function PublicMenu() {
  const { branchCode = "" } = useParams();
  const { t, language } = useGuestText();
  const [data, setData] = useState<PublicMenuData | null>(null);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    publicMenu(branchCode)
      .then((next) => !stop && setData(next))
      .catch((error) => !stop && setFailure(guestError(t, error)));

    return () => {
      stop = true;
    };
  }, [branchCode, t]);

  const branding = useMemo(() => {
    const base = brandingOf(data?.branding);

    return { ...base, digital: { ...base.digital, orderingEnabled: false } };
  }, [data?.branding]);

  if (failure) return <Message title={t("guest.cantOpen")} body={failure} />;

  if (!data) return <Loading />;

  return (
    <DigitalMenu
      branding={branding}
      menu={data.menu}
      language={language}
      restaurantName={data.restaurant_name}
      mediaBase={MEDIA_BASE}
      className="h-full"
    />
  );
}
