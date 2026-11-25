import {
  createPortal,
} from "react-dom";

import {
  QrCode,
  useMenuText,
} from "@onsetway/menu-renderer";

import {
  SUPPORTED_LANGUAGES,
} from "@onsetway/i18n";

import type {
  KioskTicket,
} from "./kiosk-logic";

/*
 * ==========================================
 * KIOSK TICKET — 80 / 58 mm thermal paper
 * ==========================================
 *
 * Hidden on screen; when printing, it is the
 * only thing on the page (a direct child of
 * <body>, every other child hidden). Thermal
 * paper has one ink, so the ticket is plain
 * black on white whatever the menu's colours.
 *
 * What shows follows the printer's layout
 * (ticket.show, paper, number size, language,
 * texts — printer-setup-2026-11-23); with no
 * layout it is the kiosk's default ticket.
 *
 * A real kiosk runs Chrome with
 * `--kiosk --kiosk-printing`: window.print()
 * then goes straight to the default printer
 * with no dialog (in a normal browser the print
 * dialog shows). Only used when the kiosk
 * prints itself (receipt mode "device").
 */
function printCss(ticket: KioskTicket): string {
  const narrow = ticket.paper === "58mm";
  const number = ticket.numberSize === "large" ? (narrow ? 32 : 40) : narrow ? 22 : 26;
  // the head prints on 72 / 48 mm of the 80 / 58 mm roll
  const printable = narrow ? 48 : 72;
  const trackQr = narrow ? 36 : 48;
  // small, still scans: a JoFotara code is ~70 modules → ≥ 0.35 mm each at 80 mm
  const einvoiceQr = narrow ? 24 : 28;

  return `
.kiosk-print { display: none; }
@media print {
  @page { margin: 0; }
  html, body { background: #fff !important; height: auto !important; min-height: 0 !important; overflow: visible !important; }
  body > *:not(.kiosk-print) { display: none !important; }
  .kiosk-print { display: block !important; width: ${printable}mm; max-width: 100%; margin: 0 auto; box-sizing: border-box; padding: ${narrow ? "3mm 1mm 6mm" : "4mm 1.5mm 8mm"}; overflow-wrap: anywhere; color: #000; background: #fff; font: ${narrow ? 10 : 12}pt/1.35 system-ui, sans-serif; }
  .kiosk-print * { color: #000 !important; }
  .kiosk-print .kt-center { text-align: center; }
  .kiosk-print .kt-logo { display: block; margin: 0 auto 2mm; max-height: ${narrow ? 14 : 18}mm; max-width: ${narrow ? 36 : 50}mm; object-fit: contain; filter: grayscale(1); }
  .kiosk-print .kt-name { font-size: ${narrow ? 11 : 13}pt; font-weight: 700; }
  .kiosk-print .kt-label { font-size: ${narrow ? 10 : 12}pt; margin-top: 3mm; }
  .kiosk-print .kt-number { font-size: ${number}pt; font-weight: 800; line-height: 1.05; margin: 1mm 0; }
  .kiosk-print .kt-type { display: inline-block; border: 0.5mm solid #000; border-radius: 2mm; padding: 0.5mm 3mm; font-weight: 700; font-size: ${narrow ? 11 : 13}pt; }
  .kiosk-print .kt-rule { border: 0; border-top: 0.4mm dashed #000; margin: 3mm 0; }
  .kiosk-print .kt-line { display: flex; gap: 2mm; align-items: baseline; }
  .kiosk-print .kt-line > .kt-grow { flex: 1; min-width: 0; }
  .kiosk-print .kt-row > :first-child, .kiosk-print .kt-total > :first-child { min-width: 0; }
  .kiosk-print bdi[dir="ltr"], .kiosk-print .kt-line > bdi, .kiosk-print .kt-row > bdi, .kiosk-print .kt-total > bdi { white-space: nowrap; flex-shrink: 0; }
  .kiosk-print .kt-qty { font-weight: 700; min-width: ${narrow ? 6 : 8}mm; }
  .kiosk-print .kt-detail { font-size: ${narrow ? 9 : 10}pt; }
  .kiosk-print .kt-row { display: flex; justify-content: space-between; gap: 2mm; }
  .kiosk-print .kt-total { display: flex; justify-content: space-between; font-size: ${narrow ? 13 : 15}pt; font-weight: 800; }
  .kiosk-print .kt-pay { margin-top: 2mm; padding: 1.5mm; border: 0.6mm solid #000; text-align: center; font-size: ${narrow ? 12 : 14}pt; font-weight: 800; }
  .kiosk-print .kt-paid { margin-top: 2mm; }
  .kiosk-print .kt-track {margin-top: 3mm; padding: 2mm; border: 0.6mm solid #000; border-radius: 2mm; text-align: center; }
  .kiosk-print .kt-track-title { font-size: ${narrow ? 12 : 14}pt; font-weight: 800; }
  .kiosk-print .kt-qr { display: block; width: ${trackQr}mm; height: ${trackQr}mm; margin: 2mm auto 1mm; }
  .kiosk-print .kt-einv { margin-top: 2mm; text-align: center; }
  .kiosk-print .kt-einv-qr { display: block; width: ${einvoiceQr}mm; height: ${einvoiceQr}mm; margin: 0 auto; }
  .kiosk-print .kt-einv-caption { font-size: ${narrow ? 7 : 8}pt; }
  .kiosk-print .kt-small { font-size: ${narrow ? 9 : 10}pt; }
}
`;
}

export function KioskTicketPrint({ ticket, restaurantName, logoUrl }: { ticket: KioskTicket; restaurantName: string; logoUrl: string | null }) {
  // the receipt's own language (the guest's, or the one the owner fixed)
  const { t } = useMenuText(ticket.language);
  const dir = SUPPORTED_LANGUAGES.find((entry) => entry.code === ticket.language)?.direction === "rtl" ? "rtl" : "ltr";
  const show = (key: string) => ticket.show[key] === true;
  const card = show("card_details") && ticket.card?.last4 ? `${(ticket.card.brand ?? "").toUpperCase()} •••• ${ticket.card.last4}`.trim() : null;
  const authCode = show("auth_code") ? ticket.card?.authCode : null;
  const txnRef = show("txn_ref") ? ticket.card?.txnRef : null;
  const payBox = !ticket.paid || show("payment_method");

  return createPortal(
    <div className="kiosk-print" dir={dir} lang={ticket.language} aria-hidden="true">
      <style>{printCss(ticket)}</style>
      <div className="kt-center">
        {show("logo") && logoUrl && <img className="kt-logo" src={logoUrl} alt="" />}
        {show("restaurant_name") && <div className="kt-name"><bdi>{restaurantName}</bdi></div>}
        {show("branch_name") && ticket.branchName && <div className="kt-small"><bdi>{ticket.branchName}</bdi></div>}
        {show("address_phone") && (ticket.address || ticket.phone) && (
          <div className="kt-small">
            {ticket.address && <bdi>{ticket.address}</bdi>}
            {ticket.address && ticket.phone && " · "}
            {ticket.phone && <bdi dir="ltr">{ticket.phone}</bdi>}
          </div>
        )}
        {show("tax_number") && ticket.taxNumber && <div className="kt-small">{t("kiosk.ticketTaxNumber")} <bdi dir="ltr">{ticket.taxNumber}</bdi></div>}
        {ticket.einvoice && (
          <div className="kt-einv">
            <QrCode value={ticket.einvoice.payload} label={t("kiosk.ticketEinvoice")} className="kt-einv-qr" />
            <div className="kt-einv-caption">{t("kiosk.ticketEinvoice")}</div>
          </div>
        )}
        <div className="kt-label">{t("kiosk.ticketOrder")}</div>
        <div className="kt-number" dir="ltr">{ticket.number}</div>
        {show("order_type") && <div className="kt-type">{t(ticket.orderType === "takeaway" ? "checkout.takeaway" : "checkout.dineIn")}</div>}
        {show("customer_name") && ticket.name && <div className="kt-label"><bdi>{ticket.name}</bdi></div>}
        {show("date_time") && <div className="kt-small">{ticket.time}</div>}
      </div>
      {show("items") && ticket.lines.length > 0 && (
        <>
          <hr className="kt-rule" />
          {ticket.lines.map((line) => (
            <div key={line.key} className="kt-line">
              <span className="kt-qty" dir="ltr">{line.qty}×</span>
              <span className="kt-grow">
                <bdi>{line.name}</bdi>
                {line.detail && <div className="kt-detail"><bdi>{line.detail}</bdi></div>}
              </span>
              {line.price && <bdi className="kt-small">{line.price}</bdi>}
            </div>
          ))}
        </>
      )}
      <hr className="kt-rule" />
      {show("subtotal") && ticket.subtotal && (
        <div className="kt-row kt-small">
          <span>{t("kiosk.ticketSubtotal")}</span>
          <bdi>{ticket.subtotal}</bdi>
        </div>
      )}
      {show("tax") && ticket.tax && (
        <div className="kt-row kt-small">
          <span>{t("kiosk.ticketTax")}</span>
          <bdi>{ticket.tax}</bdi>
        </div>
      )}
      <div className="kt-total">
        <span>{t("kiosk.ticketTotal")}</span>
        <bdi>{ticket.total}</bdi>
      </div>
      {payBox && <div className="kt-pay">{ticket.paid ? t(ticket.payment === "card" ? "kiosk.ticketPaidCard" : "kiosk.ticketPaid") : t("kiosk.ticketPayCounter")}</div>}
      {ticket.paid && (card || authCode || txnRef) && (
        <div className="kt-small kt-paid">
          {card && (
            <div className="kt-row">
              <span>{t("kiosk.ticketCard")}</span>
              <bdi dir="ltr">{card}</bdi>
            </div>
          )}
          {authCode && (
            <div className="kt-row">
              <span>{t("kiosk.ticketAuthCode")}</span>
              <bdi dir="ltr">{authCode}</bdi>
            </div>
          )}
          {txnRef && (
            <div className="kt-row">
              <span>{t("kiosk.ticketReference")}</span>
              <bdi dir="ltr">{txnRef}</bdi>
            </div>
          )}
        </div>
      )}
      {show("tracking_qr") && ticket.trackUrl && (
        <div className="kt-track">
          <div className="kt-track-title">{t("kiosk.trackScan")}</div>
          <QrCode value={ticket.trackUrl} label={t("kiosk.trackScan")} className="kt-qr" />
          <div className="kt-small">{t("kiosk.trackRing")}</div>
        </div>
      )}
      {(show("thanks_text") || (show("footer_note") && ticket.note)) && (
        <>
          <hr className="kt-rule" />
          {show("thanks_text") && <div className="kt-center kt-small">{ticket.thanks || t("kiosk.ticketThanks")}</div>}
          {show("footer_note") && ticket.note && <div className="kt-center kt-small">{ticket.note}</div>}
        </>
      )}
    </div>,
    document.body,
  );
}
