import {
  useRef,
  useState,
} from "react";

import {
  ScanBarcode,
  X,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  IconButton,
  Input,
} from "@onsetway/ui";

import {
  fmtQty,
} from "../docs/doc-common";

import {
  usePurErrorToast,
} from "../gaps/gaps-ui";

import {
  PUR,
} from "../purchasing-permissions";

import {
  lineFromLookup,
  scanSupplier,
  useBarcodeLookup,
  type BarcodeLookup,
  type ScannedLine,
} from "./pur-barcodes";

/*
 * ==========================================
 * SCAN TO ADD A LINE (X4 §2–§3)
 * ==========================================
 *
 * On an order or a goods receipt: a scanner
 * types the code and Enter. The scan
 * (GET /purchasing/lookup) gives the item and
 * unit; the line is added at once and what the
 * scan knows (price, last purchase, stock,
 * open orders, tax rate) stays shown for the
 * last code. Hidden without pur.barcode.scan.
 *
 * The scanned code stays in the box, selected:
 * the next scan simply replaces it.
 * mode "line" adds a line to a document;
 * "pick" fills a single item field (stock
 * movement, reservation).
 */
export function BarcodeScanBox({
  supplierId,
  branchId,
  onScanned,
  mode = "line",
}: {
  supplierId?: string;
  branchId?: string;
  onScanned: (line: ScannedLine, result: BarcodeLookup) => void;
  mode?: "line" | "pick";
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const canScan =
    useCan(PUR.barcodeScan);

  const lookup =
    useBarcodeLookup();

  const showError =
    usePurErrorToast();

  const [
    code,
    setCode,
  ] =
    useState("");

  const [
    last,
    setLast,
  ] =
    useState<BarcodeLookup | null>(null);

  const inputRef =
    useRef<HTMLInputElement>(null);

  if (!canScan) return null;

  const scan =
    () => {
      const barcode = code.trim();

      if (!barcode || lookup.isPending) return;

      lookup
        .mutateAsync({ barcode, ...(supplierId ? { supplier_id: supplierId } : {}), ...(branchId ? { branch_id: branchId } : {}) })
        .then((result) => {
          setLast(result);
          onScanned(lineFromLookup(result, supplierId), result);
          requestAnimationFrame(() => inputRef.current?.select());
        })
        .catch(showError);
    };

  return (
    <section className="space-y-3 rounded-card border border-dashed border-border p-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <label
          htmlFor="pur-scan"
          className="type-body-sm font-semibold text-fg sm:w-40"
        >
          {t("barcodes.scan")}
        </label>
        <div className="flex flex-1 gap-2">
          <Input
            ref={inputRef}
            id="pur-scan"
            dir="ltr"
            autoComplete="off"
            maxLength={60}
            placeholder={t("barcodes.scanPlaceholder")}
            startIcon={<ScanBarcode aria-hidden="true" />}
            value={code}
            onChange={(event) => setCode(event.target.value)}
            onFocus={(event) => event.currentTarget.select()}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;

              event.preventDefault();
              scan();
            }}
          />
          <Button
            type="button"
            variant="outline"
            isLoading={lookup.isPending}
            disabled={!code.trim()}
            onClick={scan}
          >
            {t(mode === "pick" ? "barcodes.findByScan" : "barcodes.addByScan")}
          </Button>
        </div>
      </div>

      {last && (
        <ScanInfo
          result={last}
          mode={mode}
          supplierId={supplierId}
          onClose={() => setLast(null)}
        />
      )}
    </section>
  );
}

function ScanInfo({
  result,
  mode,
  supplierId,
  onClose,
}: {
  result: BarcodeLookup;
  mode: "line" | "pick";
  supplierId?: string;
  onClose: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const supplier =
    scanSupplier(result, supplierId);

  const rate =
    supplier?.tax_rate_percent ?? result.tax_rate_percent ?? null;

  const facts: { label: string; value: string }[] = [
    { label: t("docs.fields.unit"), value: result.unit.is_base_unit ? result.unit.uom_code : t("barcodes.unitOf", { unit: result.unit.uom_code, factor: fmtQty(result.unit.factor_to_base), base: result.item.base_uom_code ?? "" }) },
    ...(supplier ? [{ label: t("barcodes.agreedPrice"), value: supplier.agreed_price === null ? t("items.noPrice") : `${fmtQty(supplier.agreed_price)}${supplier.price_expired ? ` · ${t("barcodes.priceExpired")}` : ""}` }] : []),
    ...(result.last_purchase ? [{ label: t("barcodes.lastPurchase"), value: t("barcodes.lastPurchaseValue", { cost: fmtQty(result.last_purchase.unit_cost), unit: result.last_purchase.uom_code ?? "", date: formatDate(result.last_purchase.receipt_date, locale) }) }] : []),
    ...(result.stock ? [{ label: t("barcodes.stock"), value: `${fmtQty(result.stock.total_qty)} ${result.stock.base_uom_code ?? ""}`.trim() }] : []),
    ...(rate !== null ? [{ label: t("barcodes.taxRate"), value: `${fmtQty(rate)}%` }] : []),
  ];

  return (
    <div className="space-y-2 rounded-input bg-surface-muted p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="type-body-sm font-semibold text-fg"><bdi>{result.item.name}</bdi></p>
          <p className="type-caption text-fg-muted">
            {t(mode === "pick" ? "barcodes.scannedItem" : "barcodes.scannedLine", { code: result.barcode })}
            {mode === "line" && result.item.requires_batch_tracking && <Badge variant="warning" className="ms-2">{t("barcodes.needsBatch")}</Badge>}
          </p>
        </div>
        <IconButton
          type="button"
          variant="ghost"
          size="sm"
          aria-label={t("barcodes.closeInfo")}
          icon={<X />}
          onClick={onClose}
        />
      </div>
      <dl className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {facts.map((fact) => (
          <div key={fact.label}>
            <dt className="type-caption text-fg-secondary">{fact.label}</dt>
            <dd className="type-body-sm text-fg"><bdi>{fact.value}</bdi></dd>
          </div>
        ))}
      </dl>
      {result.suppliers.length > 1 && (
        <p className="type-caption text-fg-secondary">
          {t("barcodes.otherSuppliers", { names: new Intl.ListFormat(locale, { type: "conjunction" }).format(result.suppliers.filter((one) => one.supplier_id !== supplier?.supplier_id).map((one) => one.supplier_name)) })}
        </p>
      )}
      {result.open_order_lines.length > 0 && (
        <div>
          <p className="type-caption text-fg-secondary">{t("barcodes.openOrders")}</p>
          <ul className="mt-1 space-y-1">
            {result.open_order_lines.map((line) => (
              <li
                key={line.line_id}
                className="flex flex-wrap items-center gap-2 type-body-sm text-fg"
              >
                <span dir="ltr">{line.po_number}</span>
                <span>{t("barcodes.openRemaining", { qty: fmtQty(line.qty_remaining) })}</span>
                {line.expected_date && <span className="text-fg-muted">{formatDate(line.expected_date, locale)}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
