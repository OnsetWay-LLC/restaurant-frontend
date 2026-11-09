import {
  BrowserRouter,
  Route,
  Routes,
} from "react-router-dom";

import {
  useGuestText,
} from "./guest-text";

import {
  Message,
} from "./guest-ui";

import {
  Kiosk,
} from "./Kiosk";

import {
  PublicMenu,
} from "./PublicMenu";

import {
  TableGuest,
} from "./TableGuest";

function NotFound() {
  const { t } = useGuestText();

  return <Message title={t("guest.cantOpen")} body={t("guestErrors.QR_TABLE_NOT_FOUND")} />;
}

/*
 * ==========================================
 * GUEST ROUTES (/apps/customer/…)
 * ==========================================
 *
 * /qr/t/:token     the QR on a table
 * /m/:branchCode   menu only (QR anywhere else)
 * /kiosk/:branch   the touch screen in the shop
 */
export default function App() {
  return (
    <BrowserRouter basename="/apps/customer">
      <Routes>
        <Route path="/qr/t/:token" element={<TableGuest />} />
        <Route path="/m/:branchCode" element={<PublicMenu />} />
        <Route path="/kiosk/:branchCode" element={<Kiosk />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
