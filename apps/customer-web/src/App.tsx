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
  Booking,
} from "./Booking";

import {
  GeoBranch,
  GeoMe,
  GeoOptout,
} from "./GeoPages";

import {
  Kiosk,
} from "./Kiosk";

import {
  OrderTracker,
} from "./OrderTracker";

import {
  PublicMenu,
} from "./PublicMenu";

import {
  RatePage,
} from "./RatePage";

import {
  ReadyBoard,
} from "./ReadyBoard";

import {
  TableGuest,
} from "./TableGuest";

import {
  Unsubscribe,
} from "./Unsubscribe";

import {
  Track,
} from "./Track";

import {
  AccountPage,
} from "./store/AccountPage";

import {
  BranchPicker,
} from "./store/BranchPicker";

import {
  CartPage,
} from "./store/CartPage";

import {
  OrderPage,
} from "./store/OrderPage";

import {
  Storefront,
} from "./store/Storefront";

import {
  TrackPage,
} from "./store/TrackPage";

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
 * /kiosk/:branch   the touch screen in the shop (device token, Q1 §4)
 * /o/:token        order status from a receipt QR (QR §1.4)
 * /board/:branch   the order-ready TV (QR §1.4), branch code or id
 * /r/:branchCode   book a table (C1 §9)
 * /unsubscribe/:t  stop marketing messages (MKT §10)
 * /track/:token  follow a delivery (D2_MAP §5)
 * /geo/b/:branch   offers sign-up from a poster (N2 §2.7)
 * /geo/me          my offers subscription (N2 §3.6)
 * /geo/optout/:t   stop geo messages (N2 §3.8)
 * /rate/:token     rate the visit from the receipt link (RTG §2.1)
 * /rate/qr/:s      rate the visit from the table QR session
 *
 * Online ordering (C1 DRC §2–§6):
 * /order                      pick a branch (or the nearest)
 * /order/:branchCode          the store (menu + server cart)
 * /order/:branchCode/cart     cart and checkout
 * /order/orders/:id           my order (status, cancel, invoice)
 * /order/track/:token         follow an order (open link)
 * /order/account              sign in by phone; my account
 */
export default function App() {
  return (
    <BrowserRouter basename="/apps/customer">
      <Routes>
        <Route path="/qr/t/:token" element={<TableGuest />} />
        <Route path="/m/:branchCode" element={<PublicMenu />} />
        <Route path="/kiosk" element={<Kiosk />} />
        <Route path="/kiosk/:branchCode" element={<Kiosk />} />
        <Route path="/o/:token" element={<OrderTracker />} />
        <Route path="/board/:branch" element={<ReadyBoard />} />
        <Route path="/r/:branchCode" element={<Booking />} />
        <Route path="/unsubscribe/:token" element={<Unsubscribe />} />
        <Route path="/track/:token" element={<Track />} />
        <Route path="/geo/b/:branchCode" element={<GeoBranch />} />
        <Route path="/geo/me" element={<GeoMe />} />
        <Route path="/geo/optout/:ticket" element={<GeoOptout />} />
        <Route path="/rate/qr/:session" element={<RatePage by="qr" />} />
        <Route path="/rate/:token" element={<RatePage by="token" />} />
        <Route path="/order" element={<BranchPicker />} />
        <Route path="/order/account" element={<AccountPage />} />
        <Route path="/order/orders/:id" element={<OrderPage />} />
        <Route path="/order/track/:token" element={<TrackPage />} />
        <Route path="/order/:branchCode" element={<Storefront />} />
        <Route path="/order/:branchCode/cart" element={<CartPage />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
