import type {
  ReactNode,
} from "react";

import {
  Scissors,
} from "lucide-react";

import {
  cn,
} from "../../lib/cn";

import {
  isShown,
  PAPER_PRINT_WIDTH_MM,
  type PrintContext,
  type PrintLayout,
} from "./print-layout";

/*
 * ==========================================
 * PRINT PREVIEW — A SAMPLE PAPER
 * ==========================================
 *
 * What the printer will put on paper with this
 * layout: a thermal roll (80 / 58 mm, black on
 * white, a cut line) or a page (A4 / A5). Each
 * element shows only when `isShown` says so.
 *
 * No i18n here: the sample data and every word
 * come in as props (the app translates them).
 * The paper is always white — it is a picture
 * of paper, in light and dark mode alike.
 */
export interface PrintPreviewItem {
  qty: number;
  name: string;
  price: string;
  unitPrice?: string;
  modifiers?: string[];
  note?: string;
  course?: string;
  seat?: string;
}

export interface PrintPreviewSample {
  logoText: string;
  /* the restaurant's own logo (menu identity); printed in grey like on thermal paper */
  logoUrl?: string | null;
  restaurantName: string;
  branchName: string;
  addressPhone: string;
  taxNumber: string;
  orderNumber: string;
  invoiceNumber: string;
  orderType: string;
  table: string;
  customerName: string;
  cashier: string;
  server: string;
  guests: string;
  dateTime: string;
  stationName: string;
  orderNote: string;
  items: PrintPreviewItem[];
  subtotal: string;
  discount: string;
  serviceCharge: string;
  tax: string;
  total: string;
  paymentMethod: string;
  cardDetails: string;
  authCode: string;
  txnRef: string;
  changeDue: string;
  reportTitle: string;
  reportRows: { label: string; value: string }[];
  printedBy: string;
  thanks: string;
  note: string;
}

export interface PrintPreviewLabels {
  order: string;
  invoice: string;
  table: string;
  customer: string;
  cashier: string;
  server: string;
  guests: string;
  subtotal: string;
  discount: string;
  serviceCharge: string;
  tax: string;
  total: string;
  payment: string;
  authCode: string;
  txnRef: string;
  changeDue: string;
  taxNumber: string;
  trackingQr: string;
  ratingQr: string;
  einvoiceQr: string;
  printedBy: string;
  printedAt: string;
  orderNote: string;
  page: string;
  cut: string;
  /*
   * Already formatted, e.g. "2 copies"; shown
   * only when more than one copy prints.
   */
  copies?: string;
  /*
   * For screen readers: "Sample of the paper".
   */
  ariaLabel: string;
}

export interface PrintPreviewProps {
  layout: PrintLayout;
  sample: PrintPreviewSample;
  labels: PrintPreviewLabels;
  context?: PrintContext;
  dir?: "ltr" | "rtl";
  className?: string;
}

/*
 * Pixels per printed millimetre on screen: the
 * roll keeps its true proportions (80 mm wider
 * than 58 mm) and still fits a side panel.
 */
const PX_PER_MM = 3.6;

export function PrintPreview({ layout, sample, labels, context = {}, dir, className }: PrintPreviewProps) {
  const thermal = layout.paper === "80mm" || layout.paper === "58mm";
  const show = (key: string) => isShown(layout, key, context);
  const body =
    layout.document === "kitchen_ticket" ? (
      <KitchenTicket layout={layout} show={show} sample={sample} labels={labels} />
    ) : layout.document === "report" ? (
      <Report show={show} sample={sample} labels={labels} />
    ) : layout.document === "label" ? (
      <Label show={show} sample={sample} />
    ) : (
      <Receipt layout={layout} show={show} sample={sample} labels={labels} />
    );

  return (
    <figure role="img" aria-label={labels.ariaLabel} dir={dir} className={cn("flex w-full flex-col items-center gap-2", className)}>
      <div className="relative w-full" style={thermal ? { maxWidth: `${PAPER_PRINT_WIDTH_MM[layout.paper] * PX_PER_MM + 24}px` } : { maxWidth: layout.paper === "a4" ? "22rem" : "17rem" }}>
        {layout.copies > 1 && (
          <span aria-hidden="true" className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-sm border border-neutral-300 bg-white shadow-sm" />
        )}
        <div
          className={cn(
            "relative bg-white text-neutral-900 shadow-md ring-1 ring-neutral-200",
            thermal ? "px-3 pt-4 pb-3 font-mono text-[11px] leading-snug" : "rounded-sm p-5 text-[9px] leading-snug",
            layout.paper === "58mm" && "text-[10px]",
          )}
          style={thermal ? undefined : { aspectRatio: layout.paper === "a4" ? "210 / 297" : "148 / 210" }}
        >
          {body}
          {thermal && layout.auto_cut && (
            <div aria-hidden="true" className="mt-3 flex items-center gap-1 text-neutral-400">
              <Scissors className="size-3 shrink-0" />
              <span className="flex-1 border-t border-dashed border-neutral-400" />
              <span className="text-[9px]">{labels.cut}</span>
            </div>
          )}
        </div>
      </div>
      {layout.copies > 1 && labels.copies && <figcaption className="type-caption text-fg-secondary">{labels.copies}</figcaption>}
    </figure>
  );
}

type Show = (key: string) => boolean;

function Rule() {
  return <div aria-hidden="true" className="my-1.5 border-t border-dashed border-neutral-400" />;
}

function Line({ start, end, strong = false }: { start: ReactNode; end?: ReactNode; strong?: boolean }) {
  return (
    <div className={cn("flex items-baseline justify-between gap-2", strong && "font-bold")}>
      <span className="min-w-0 break-words">{start}</span>
      {end !== undefined && <span className="shrink-0 tabular-nums">{end}</span>}
    </div>
  );
}

function Logo({ text, url }: { text: string; url?: string | null }) {
  if (url) return <img src={url} alt="" className="mx-auto mb-1 block max-h-12 max-w-[60%] object-contain grayscale" />;

  return (
    <span aria-hidden="true" className="mx-auto mb-1 flex size-9 items-center justify-center rounded-full border-2 border-neutral-900 text-[11px] font-black">
      {text}
    </span>
  );
}

/*
 * A QR-looking square (not a real code): the
 * three corner marks and a fixed pattern from
 * the caption, so it doesn't flicker.
 */
function FakeQr({ seed, caption, small = false }: { seed: string; caption: string; small?: boolean }) {
  const size = 21;
  let hash = 0;

  for (const char of seed) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;

  const cells: ReactNode[] = [];
  const corner = (x: number, y: number) => (x < 7 && y < 7) || (x >= size - 7 && y < 7) || (x < 7 && y >= size - 7);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      if (corner(x, y)) continue;

      hash = (hash * 1103515245 + 12345) >>> 0;

      if (hash % 7 < 3) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width={1} height={1} />);
    }
  }

  const finder = (x: number, y: number) => (
    <g key={`f-${x}-${y}`}>
      <rect x={x} y={y} width={7} height={7} />
      <rect x={x + 1} y={y + 1} width={5} height={5} fill="#fff" />
      <rect x={x + 2} y={y + 2} width={3} height={3} />
    </g>
  );

  return (
    <div className="flex flex-col items-center gap-1 py-1">
      <svg aria-hidden="true" viewBox={`0 0 ${size} ${size}`} className={small ? "size-11" : "size-16"} shapeRendering="crispEdges" fill="currentColor">
        {finder(0, 0)}
        {finder(size - 7, 0)}
        {finder(0, size - 7)}
        {cells}
      </svg>
      <span className="text-center text-[9px]">{caption}</span>
    </div>
  );
}

function OrderNumber({ layout, label, value }: { layout: PrintLayout; label: string; value: string }) {
  const large = layout.order_number_size === "large";

  return (
    <div className="py-1 text-center">
      <div className="text-[9px] uppercase tracking-wide">{label}</div>
      <div className={cn("font-black tabular-nums", large ? "text-3xl leading-tight" : "text-sm")}>{value}</div>
    </div>
  );
}

function Header({ show, sample, labels }: { show: Show; sample: PrintPreviewSample; labels: PrintPreviewLabels }) {
  const any = ["logo", "restaurant_name", "branch_name", "address_phone", "tax_number"].some(show);

  if (!any) return null;

  return (
    <div className="flex flex-col items-center text-center">
      {show("logo") && <Logo text={sample.logoText} url={sample.logoUrl} />}
      {show("restaurant_name") && <div className="text-[13px] font-bold">{sample.restaurantName}</div>}
      {show("branch_name") && <div>{sample.branchName}</div>}
      {show("address_phone") && <div className="text-[9px]">{sample.addressPhone}</div>}
      {show("tax_number") && (
        <div className="text-[9px]">
          {labels.taxNumber} <bdi className="tabular-nums">{sample.taxNumber}</bdi>
        </div>
      )}
    </div>
  );
}

function Items({ layout, show, sample }: { layout: PrintLayout; show: Show; sample: PrintPreviewSample }) {
  if (!show("items")) return null;

  return (
    <div className="space-y-1">
      {sample.items.map((item, index) => (
        <div key={index}>
          <Line start={`${item.qty} × ${item.name}`} end={layout.document === "kitchen_ticket" ? undefined : item.price} />
          {show("unit_prices") && item.unitPrice && <div className="ps-3 text-[9px] text-neutral-600">@ {item.unitPrice}</div>}
          {show("modifiers") && item.modifiers?.map((modifier) => <div key={modifier} className="ps-3 text-[10px]">+ {modifier}</div>)}
          {show("item_notes") && item.note && <div className="ps-3 text-[10px] italic">» {item.note}</div>}
        </div>
      ))}
    </div>
  );
}

function Receipt({ layout, show, sample, labels }: { layout: PrintLayout; show: Show; sample: PrintPreviewSample; labels: PrintPreviewLabels }) {
  const kiosk = layout.document === "kiosk_receipt";
  const totals = (["subtotal", "discount", "service_charge", "tax"] as const).filter(show);
  const payment = ["payment_method", "card_details", "auth_code", "txn_ref", "change_due"].some(show);
  const codes = ["tracking_qr", "rating_qr", ...(kiosk ? [] : ["einvoice_qr"])].some(show);

  return (
    <div>
      <Header show={show} sample={sample} labels={labels} />
      {/* kiosk: the e-invoice QR small at the top, under the header */}
      {kiosk && show("einvoice_qr") && <FakeQr seed="einvoice" caption={labels.einvoiceQr} small />}
      <Rule />
      {kiosk && show("order_number") && <OrderNumber layout={layout} label={labels.order} value={sample.orderNumber} />}
      <div className="space-y-0.5">
        {show("invoice_number") && <Line start={labels.invoice} end={<bdi>{sample.invoiceNumber}</bdi>} strong />}
        {!kiosk && show("order_number") && <Line start={labels.order} end={<bdi>{sample.orderNumber}</bdi>} />}
        {show("order_type") && <div className="text-center font-bold">{sample.orderType}</div>}
        {show("table") && <Line start={labels.table} end={sample.table} />}
        {show("customer_name") && <Line start={labels.customer} end={<bdi>{sample.customerName}</bdi>} />}
        {show("cashier") && <Line start={labels.cashier} end={<bdi>{sample.cashier}</bdi>} />}
        {show("date_time") && <div className="text-center text-[9px]">{sample.dateTime}</div>}
      </div>
      <Rule />
      <Items layout={layout} show={show} sample={sample} />
      <Rule />
      <div className="space-y-0.5">
        {totals.includes("subtotal") && <Line start={labels.subtotal} end={sample.subtotal} />}
        {totals.includes("discount") && <Line start={labels.discount} end={sample.discount} />}
        {totals.includes("service_charge") && <Line start={labels.serviceCharge} end={sample.serviceCharge} />}
        {totals.includes("tax") && <Line start={labels.tax} end={sample.tax} />}
        {show("total") && (
          <div className="pt-0.5 text-[13px]">
            <Line start={labels.total} end={sample.total} strong />
          </div>
        )}
      </div>
      {payment && (
        <>
          <Rule />
          <div className="space-y-0.5">
            {show("payment_method") && <Line start={labels.payment} end={sample.paymentMethod} />}
            {show("card_details") && <Line start="" end={<bdi className="tabular-nums">{sample.cardDetails}</bdi>} />}
            {show("auth_code") && <Line start={labels.authCode} end={<bdi className="tabular-nums">{sample.authCode}</bdi>} />}
            {show("txn_ref") && <Line start={labels.txnRef} end={<bdi className="tabular-nums">{sample.txnRef}</bdi>} />}
            {show("change_due") && <Line start={labels.changeDue} end={sample.changeDue} />}
          </div>
        </>
      )}
      {codes && (
        <>
          <Rule />
          <div className="flex flex-wrap items-start justify-center gap-3">
            {!kiosk && show("einvoice_qr") && <FakeQr seed="einvoice" caption={labels.einvoiceQr} />}
            {show("tracking_qr") && <FakeQr seed="tracking" caption={labels.trackingQr} />}
            {show("rating_qr") && <FakeQr seed="rating" caption={labels.ratingQr} />}
          </div>
        </>
      )}
      {(show("thanks_text") || show("footer_note")) && (
        <>
          <Rule />
          {show("thanks_text") && sample.thanks && <div className="text-center font-bold">{sample.thanks}</div>}
          {show("footer_note") && sample.note && <div className="text-center text-[9px]">{sample.note}</div>}
        </>
      )}
    </div>
  );
}

function KitchenTicket({ layout, show, sample, labels }: { layout: PrintLayout; show: Show; sample: PrintPreviewSample; labels: PrintPreviewLabels }) {
  const courses = [...new Set(sample.items.map((item) => item.course ?? ""))];

  return (
    <div>
      {(show("station_name") || show("printed_at")) && (
        <div className="flex items-baseline justify-between gap-2">
          {show("station_name") && <span className="font-bold uppercase">{sample.stationName}</span>}
          {show("printed_at") && <span className="text-[9px] tabular-nums">{sample.dateTime}</span>}
        </div>
      )}
      <OrderNumber layout={layout} label={labels.order} value={sample.orderNumber} />
      <div className="space-y-0.5">
        {show("order_type") && <div className="bg-neutral-900 py-0.5 text-center font-bold text-white">{sample.orderType}</div>}
        {show("table") && <Line start={labels.table} end={sample.table} strong />}
        {show("guests") && <Line start={labels.guests} end={sample.guests} />}
        {show("server_name") && <Line start={labels.server} end={<bdi>{sample.server}</bdi>} />}
        {show("customer_name") && <Line start={labels.customer} end={<bdi>{sample.customerName}</bdi>} />}
        {show("order_note") && (
          <div className="border border-neutral-900 px-1.5 py-0.5 font-bold">
            {labels.orderNote}: {sample.orderNote}
          </div>
        )}
      </div>
      <Rule />
      <div className="space-y-1">
        {courses.map((course) => (
          <div key={course || "none"} className="space-y-1">
            {show("course") && course && <div className="text-center text-[9px] font-bold uppercase">— {course} —</div>}
            {sample.items
              .filter((item) => (item.course ?? "") === course)
              .map((item, index) => (
                <div key={index}>
                  <div className="text-[13px] font-bold">
                    {item.qty} × {item.name}
                    {show("seat") && item.seat && <span className="ms-1 text-[10px] font-normal">({item.seat})</span>}
                  </div>
                  {show("modifiers") && item.modifiers?.map((modifier) => <div key={modifier} className="ps-3">+ {modifier}</div>)}
                  {show("item_notes") && item.note && <div className="ps-3 font-bold">» {item.note}</div>}
                </div>
              ))}
          </div>
        ))}
      </div>
    </div>
  );
}

function Report({ show, sample, labels }: { show: Show; sample: PrintPreviewSample; labels: PrintPreviewLabels }) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-start justify-between gap-3 border-b border-neutral-300 pb-2">
        <div className="flex items-center gap-2">
          {show("logo") && <Logo text={sample.logoText} url={sample.logoUrl} />}
          <div>
            {show("restaurant_name") && <div className="text-[11px] font-bold">{sample.restaurantName}</div>}
            {show("branch_name") && <div>{sample.branchName}</div>}
          </div>
        </div>
        <div className="text-end text-[8px] text-neutral-600">
          {show("printed_by") && (
            <div>
              {labels.printedBy}: <bdi>{sample.printedBy}</bdi>
            </div>
          )}
          {show("printed_at") && (
            <div>
              {labels.printedAt}: <bdi className="tabular-nums">{sample.dateTime}</bdi>
            </div>
          )}
        </div>
      </div>
      <div className="py-2 text-[12px] font-bold">{sample.reportTitle}</div>
      <div className="divide-y divide-neutral-200 border-y border-neutral-300">
        {sample.reportRows.map((row) => (
          <div key={row.label} className="flex justify-between gap-2 py-1">
            <span>{row.label}</span>
            <span className="tabular-nums">{row.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex items-end justify-between gap-2 pt-3 text-[8px] text-neutral-600">
        <span>{show("footer_note") ? sample.note : ""}</span>
        {show("page_numbers") && <span className="shrink-0">{labels.page}</span>}
      </div>
    </div>
  );
}

function Label({ show, sample }: { show: Show; sample: PrintPreviewSample }) {
  const item = sample.items[0];

  return (
    <div className="space-y-0.5 rounded border-2 border-neutral-900 p-2">
      {show("order_number") && <div className="text-end text-[13px] font-black tabular-nums">{sample.orderNumber}</div>}
      {show("item_name") && item && <div className="text-[14px] font-bold leading-tight">{item.name}</div>}
      {show("modifiers") && item?.modifiers?.map((modifier) => <div key={modifier}>+ {modifier}</div>)}
      {show("customer_name") && (
        <div className="font-bold">
          <bdi>{sample.customerName}</bdi>
        </div>
      )}
      {show("date_time") && <div className="text-[9px] tabular-nums">{sample.dateTime}</div>}
    </div>
  );
}
