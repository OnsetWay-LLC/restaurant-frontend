import {
  useEffect,
} from "react";

import {
  useLocation,
} from "react-router-dom";

import {
  FullPageLoader,
} from "@onsetway/error-pages";

import {
  accountHrefFor,
} from "../../../lib/platform-links";

/*
 * ==========================================
 * /me, /me/attendance → «My account»
 * ==========================================
 *
 * The employee's own corner moved to platform
 * «My account» (/account) so staff with POS
 * or KDS only can punch too. Old links and
 * bookmarks still land on the right tab.
 */
export function GoToAccount() {
  const {
    pathname,
    search,
  } =
    useLocation();

  useEffect(() => {
    window.location.replace(
      accountHrefFor(
        pathname,
        search,
      ),
    );
  }, [pathname, search]);

  return (
    <FullPageLoader />
  );
}
