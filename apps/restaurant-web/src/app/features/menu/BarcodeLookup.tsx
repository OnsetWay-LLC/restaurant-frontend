import {
  useState,
} from "react";

import {
  ImageOff,
  ScanBarcode,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ALLERGENS,
  formatMenuPrice,
  mediaUrl,
  SALES_CHANNELS,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  buttonVariants,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../branch/branch.types";

import {
  apiMediaBase,
} from "../../lib/media-base";

import {
  useTaxGroups,
} from "../tax/tax.queries";

import {
  BARCODE_MAX,
  cleanBarcode,
  knownPriceSource,
  knownTaxTreatment,
  lookupBarcode,
  lookupPath,
  scanBranch,
  taxRateText,
  type LookupReply,
  type ScanResult,
} from "./barcode-lookup";

import {
  STATUS_TONE,
  type ItemStatus,
} from "./items/items";

import {
  pickName,
  useMenuSettings,
} from "./menu-common";

const ALL_CHANNELS = "all";

/*
 * "Find by barcode" on the items and combos
 * lists: scan or type, then see what the
 * barcode sells as (X4 §1) and open it. With one
 * branch picked in the header, the prices,
 * tax and availability are that branch's.
 */
export function BarcodeLookup() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const showError =
    useErrorToast();

  const {
    selectedBranchId,
  } =
    useBranchContext();

  const branchId =
    scanBranch(selectedBranchId, ALL_BRANCHES);

  const [
    text,
    setText,
  ] =
    useState("");

  const [
    channel,
    setChannel,
  ] =
    useState(ALL_CHANNELS);

  const [
    busy,
    setBusy,
  ] =
    useState(false);

  const [
    missing,
    setMissing,
  ] =
    useState<string | null>(null);

  const [
    reply,
    setReply,
  ] =
    useState<LookupReply | null>(null);

  const find =
    async () => {
      const barcode = cleanBarcode(text);

      if (!barcode) return;

      setBusy(true);
      setMissing(null);
      setReply(null);

      try {
        const found = await lookupBarcode(barcode, branchId, channel === ALL_CHANNELS ? undefined : channel);

        if (found && lookupPath(found)) setReply(found);
        else setMissing(barcode);
      } catch (error) {
        showError(error);
      } finally {
        setBusy(false);
      }
    };

  return (
    <div className="flex flex-col gap-3">
      <form
        role="search"
        aria-label={t("lookup.label")}
        className="flex max-w-2xl flex-col gap-1"
        onSubmit={(event) => {
          event.preventDefault();
          void find();
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="relative min-w-0 flex-1 basis-56">
            <ScanBarcode
              aria-hidden="true"
              className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-fg-muted"
            />
            <Input
              aria-label={t("lookup.label")}
              placeholder={t("lookup.placeholder")}
              dir="ltr"
              inputMode="text"
              autoComplete="off"
              maxLength={BARCODE_MAX}
              className="ps-9"
              value={text}
              onChange={(event) => {
                setText(event.target.value);
                setMissing(null);
              }}
            />
          </span>
          {branchId && (
            <Select
              aria-label={t("lookup.channel")}
              dir={i18n.dir()}
              value={channel}
              onValueChange={setChannel}
              options={[{ value: ALL_CHANNELS, label: t("lookup.allChannels") }, ...SALES_CHANNELS.map((value) => ({ value, label: t(`items.channels.${value}`) }))]}
            />
          )}
          <Button
            type="submit"
            variant="outline"
            disabled={busy || !cleanBarcode(text)}
          >
            {t("lookup.find")}
          </Button>
        </div>
        <p
          role="status"
          className="type-caption text-fg-secondary"
        >
          {missing ? t("lookup.notFound", { barcode: missing }) : ""}
        </p>
      </form>
      {reply && (
        <ScanCard
          reply={reply}
          hasBranch={Boolean(branchId)}
          onClose={() => setReply(null)}
        />
      )}
    </div>
  );
}

function ScanCard({
  reply,
  hasBranch,
  onClose,
}: {
  reply: LookupReply;
  hasBranch: boolean;
  onClose: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const settings =
    useMenuSettings();

  const scan: ScanResult | null =
    reply.scan ?? null;

  const channels =
    scan?.channels ?? [];

  const groups =
    useTaxGroups(channels.some((row) => row.tax_group_code));

  const groupName =
    (code: string | null) => (code ? (groups.data ?? []).find((group) => group.code === code)?.name ?? code : t("tax.none"));

  const path =
    lookupPath(reply);

  const target =
    reply.type === "combo" ? reply.combo : reply.item;

  const name =
    scan ? pickName(scan, language) : target ? pickName(target, language) : "";

  const baseCurrency =
    scan?.branch_currency || settings.data?.base_currency || "";

  const status =
    scan?.status && scan.status in STATUS_TONE ? (scan.status as ItemStatus) : null;

  const allergens =
    (scan?.allergens ?? []).filter((code) => (ALLERGENS as readonly string[]).includes(code));

  const availability =
    scan?.availability ?? null;

  return (
    <section
      aria-label={t("lookup.resultTitle")}
      className="space-y-4 rounded-card border border-border bg-surface p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-start gap-3">
        {scan?.image_url ? (
          <img
            alt=""
            src={mediaUrl(scan.image_url, apiMediaBase()) ?? undefined}
            className="size-16 shrink-0 rounded-control object-cover"
          />
        ) : (
          <span className="inline-flex size-16 shrink-0 items-center justify-center rounded-control bg-surface-muted text-fg-muted">
            <ImageOff
              aria-hidden="true"
              className="size-5"
            />
          </span>
        )}
        <div className="min-w-0 flex-1 space-y-1">
          <h2 className="type-body font-semibold text-fg">
            <bdi>{name}</bdi>
          </h2>
          <p className="type-caption text-fg-secondary">
            {reply.type === "combo" ? t("lookup.kindCombo") : t("lookup.kindItem")}
            {scan?.category && (
              <>
                {" · "}
                <bdi>{pickName(scan.category, language)}</bdi>
              </>
            )}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            {status && <Badge variant={STATUS_TONE[status]}>{t(`items.statuses.${status}`)}</Badge>}
            {hasBranch && scan?.is_86 && <Badge variant="danger">{t("lookup.paused")}</Badge>}
            {hasBranch && availability && (
              <Badge variant={availability.available ? "success" : "warning"}>
                {availability.available ? t("branchTab.available") : availabilityReason(t, availability.reason)}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {path && (
            <Link
              to={path}
              className={buttonVariants({ variant: "outline" })}
            >
              {reply.type === "combo" ? t("lookup.openCombo") : t("lookup.openItem")}
            </Link>
          )}
          <Button
            variant="ghost"
            onClick={onClose}
          >
            {t("lookup.close")}
          </Button>
        </div>
      </div>

      {scan && (
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="type-caption text-fg-secondary">{t("lookup.basePrice")}</dt>
            <dd className="type-body text-fg">
              {scan.is_open_price ? t("items.openPrice") : formatMenuPrice(scan.base_price ?? null, baseCurrency, language)}
            </dd>
          </div>
          <div>
            <dt className="type-caption text-fg-secondary">{t("lookup.modifierGroups")}</dt>
            <dd className="type-body text-fg">{t("lookup.groupCount", { count: scan.modifier_group_count ?? 0 })}</dd>
          </div>
          <div>
            <dt className="type-caption text-fg-secondary">{t("items.allergensTitle")}</dt>
            <dd className="flex flex-wrap gap-1 type-body text-fg">
              {allergens.length ? allergens.map((code) => <Badge key={code} variant="neutral">{t(`items.allergens.${code}`)}</Badge>) : t("lookup.noAllergens")}
            </dd>
          </div>
        </dl>
      )}

      {scan && !hasBranch && <p className="type-caption text-fg-secondary">{t("lookup.pickBranch")}</p>}

      {scan && hasBranch && (
        channels.length ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("prices.channel")}</TableHead>
                  <TableHead>{t("items.price")}</TableHead>
                  <TableHead>{t("tax.group")}</TableHead>
                  <TableHead>{t("lookup.taxRate")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {channels.map((row) => {
                  const source = knownPriceSource(row.price_source);
                  const treatment = knownTaxTreatment(row.tax_treatment);
                  const rate = taxRateText(row.tax_rate_percent);

                  return (
                    <TableRow key={row.channel}>
                      <TableCell>{(SALES_CHANNELS as readonly string[]).includes(row.channel) ? t(`items.channels.${row.channel}`) : t("prices.channel")}</TableCell>
                      <TableCell>
                        <span className="block">
                          {row.price === null ? t("items.openPrice") : formatMenuPrice(row.price, row.currency_code || baseCurrency, language)}
                        </span>
                        {source && <span className="block type-caption text-fg-secondary">{t(`lookup.sources.${source}`)}</span>}
                      </TableCell>
                      <TableCell><bdi>{groupName(row.tax_group_code)}</bdi></TableCell>
                      <TableCell>
                        <span className="block">{rate === null ? t("lookup.noRate") : t("lookup.ratePercent", { rate })}</span>
                        {treatment && <span className="block type-caption text-fg-secondary">{t(`lookup.treatments.${treatment}`)}</span>}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="type-caption text-fg-secondary">{t("lookup.noChannels")}</p>
        )
      )}
    </section>
  );
}

const REASONS = ["item_not_active", "other_branch", "suspended", "outside_schedule", "modifier_unavailable", "price_missing"];

function availabilityReason(t: (key: string) => string, reason: string | null): string {
  return reason && REASONS.includes(reason) ? t(`branchTab.reasons.${reason}`) : t("lookup.notOnSale");
}
