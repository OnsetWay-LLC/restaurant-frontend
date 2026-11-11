import {
  useState,
} from "react";

import {
  Plus,
  Trash2,
} from "lucide-react";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatMenuPrice,
} from "@onsetway/menu-renderer";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  Section,
} from "../menu-ui";

import {
  channelRows,
  priceProblem,
  toAmount,
  useBranchPrice,
  useChannelPrice,
  useItemPrices,
  type ChannelPrice,
  type MenuOwner,
  type SalesChannel,
} from "./item-extras";

import {
  SALES_CHANNELS,
  type MenuItemDetail,
} from "./items";

/*
 * One channel's own price: empty means it sells
 * at the base price.
 */
function ChannelRow({
  itemId,
  row,
  currency,
  owner,
}: {
  itemId: string;
  row: ChannelPrice;
  currency: string;
  owner?: MenuOwner;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const save =
    useChannelPrice();

  const [
    value,
    setValue,
  ] =
    useState(row.price === null ? "" : String(Number(row.price)));

  const problem =
    value.trim() ? priceProblem(value) : null;

  const changed =
    value.trim() !== (row.price === null ? "" : String(Number(row.price)));

  const submit =
    async (price: number | null) => {
      try {
        await save.mutateAsync({ id: itemId, channel: row.channel, price, base: owner });
        toast.success(t("prices.saved"));

        if (price === null) setValue("");
      } catch (error) {
        showError(error);
      }
    };

  return (
    <TableRow>
      <TableCell className="font-semibold text-fg">{t(`items.channels.${row.channel}`)}</TableCell>
      <TableCell>
        <Input
          aria-label={t("prices.channelPrice", { channel: t(`items.channels.${row.channel}`) })}
          inputMode="decimal"
          dir="ltr"
          className="w-32"
          placeholder={t("prices.useBase")}
          isInvalid={Boolean(problem)}
          value={value}
          onChange={(event) => setValue(event.target.value)}
        />
        {problem && <p className="mt-1 type-caption text-danger">{t(problem)}</p>}
      </TableCell>
      <TableCell>{row.effective_price === null ? "—" : formatMenuPrice(row.effective_price, currency, language)}</TableCell>
      <TableCell>
        <span className="flex gap-1">
          <Button
            size="sm"
            variant="outline"
            disabled={!changed || Boolean(problem) || save.isPending}
            onClick={() => {
              void submit(value.trim() ? toAmount(value) : null);
            }}
          >
            {t("shared.save")}
          </Button>
          {row.price !== null && (
            <IconButton
              variant="ghost"
              aria-label={t("prices.clear")}
              icon={<Trash2 />}
              disabled={save.isPending}
              onClick={() => {
                void submit(null);
              }}
            />
          )}
        </span>
      </TableCell>
    </TableRow>
  );
}

/*
 * ==========================================
 * ITEM — PRICES (§6, v2.0 §1.4)
 * ==========================================
 *
 * Which price wins: the branch's price for the
 * channel, then the channel's, then the base.
 * A branch price is in that branch's currency.
 */
export function ItemPricesTab({
  item,
  owner,
  missingHint,
}: {
  item: Pick<MenuItemDetail, "id" | "is_open_price" | "base_currency">;
  owner?: MenuOwner;
  missingHint?: (currencies: string) => string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const {
    branches,
  } =
    useBranchContext();

  const prices =
    useItemPrices(item.id, owner);

  const branchPrice =
    useBranchPrice();

  const [
    branchId,
    setBranchId,
  ] =
    useState("");

  const [
    channel,
    setChannel,
  ] =
    useState<SalesChannel>("dine_in");

  const [
    price,
    setPrice,
  ] =
    useState("");

  const [
    tried,
    setTried,
  ] =
    useState(false);

  if (item.is_open_price) {
    return (
      <InfoBanner
        tone="info"
        title={t("prices.openPrice")}
      />
    );
  }

  if (prices.isPending) return <Skeleton className="h-64 w-full" />;

  if (prices.isError) {
    return (
      <QueryErrorState
        error={prices.error}
        onRetry={() => {
          void prices.refetch();
        }}
      />
    );
  }

  const data =
    prices.data;

  const base =
    data.base_currency ?? item.base_currency ?? "";

  const branch =
    branches.find((row) => row.id === branchId);

  const priceError =
    tried ? (priceProblem(price) ?? (!branchId ? "prices.chooseBranch" : null)) : null;

  const addBranchPrice =
    async () => {
      setTried(true);

      if (!branchId || priceProblem(price)) return;

      try {
        await branchPrice.mutateAsync({ id: item.id, branchId, channel, price: toAmount(price), base: owner });
        toast.success(t("prices.saved"));
        setPrice("");
        setTried(false);
      } catch (error) {
        showError(error);
      }
    };

  return (
    <div className="space-y-5">
      {Boolean(data.missing_currencies?.length) && (
        <InfoBanner
          tone="warning"
          title={(missingHint ?? ((currencies: string) => t("prices.missingCurrencies", { currencies })))(new Intl.ListFormat(language).format(data.missing_currencies ?? []))}
        />
      )}

      <Section
        title={t("prices.channelsTitle")}
        description={t("prices.channelsHint", { price: formatMenuPrice(data.base_price, base, language) })}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("prices.channel")}</TableHead>
                <TableHead>{t("prices.ownPrice", { currency: base })}</TableHead>
                <TableHead>{t("prices.sellsAt")}</TableHead>
                <TableHead>{t("shared.actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {channelRows(data).map((row) => (
                <ChannelRow
                  key={`${row.channel}-${row.price ?? ""}`}
                  itemId={item.id}
                  owner={owner}
                  row={row}
                  currency={base}
                />
              ))}
            </TableBody>
          </Table>
        </div>
      </Section>

      <Section
        title={t("prices.branchesTitle")}
        description={t("prices.branchesHint")}
      >
        {data.branch_overrides.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("prices.noBranchPrices")}</p>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t("shared.branch")}</TableHead>
                  <TableHead>{t("prices.channel")}</TableHead>
                  <TableHead>{t("items.price")}</TableHead>
                  <TableHead>{t("shared.actions")}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.branch_overrides.map((row) => (
                  <TableRow key={`${row.branch_id}-${row.channel}`}>
                    <TableCell><bdi>{row.branch_name}</bdi></TableCell>
                    <TableCell>{t(`items.channels.${row.channel}`)}</TableCell>
                    <TableCell>{formatMenuPrice(row.price, row.currency_code ?? branches.find((other) => other.id === row.branch_id)?.currencyCode ?? base, language)}</TableCell>
                    <TableCell>
                      <IconButton
                        variant="ghost"
                        aria-label={t("prices.removeBranchPrice")}
                        icon={<Trash2 />}
                        disabled={branchPrice.isPending}
                        onClick={() => {
                          void branchPrice
                            .mutateAsync({ id: item.id, branchId: row.branch_id, channel: row.channel, price: null, base: owner })
                            .then(() => toast.success(t("prices.saved")))
                            .catch(showError);
                        }}
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        <div className="flex flex-wrap items-end gap-3 rounded-card border border-border p-3">
          <FormField
            id="branch-price-branch"
            label={t("shared.branch")}
            className="min-w-40 flex-1 gap-1"
          >
            <Select
              aria-label={t("shared.branch")}
              dir={i18n.dir()}
              value={branchId}
              placeholder={t("prices.chooseBranch")}
              onValueChange={setBranchId}
              options={branches.map((row) => ({ value: row.id, label: row.name }))}
            />
          </FormField>
          <FormField
            id="branch-price-channel"
            label={t("prices.channel")}
            className="min-w-36 gap-1"
          >
            <Select
              aria-label={t("prices.channel")}
              dir={i18n.dir()}
              value={channel}
              onValueChange={(value) => setChannel(value as SalesChannel)}
              options={SALES_CHANNELS.map((code) => ({ value: code, label: t(`items.channels.${code}`) }))}
            />
          </FormField>
          <FormField
            id="branch-price-amount"
            label={branch ? t("prices.ownPrice", { currency: branch.currencyCode }) : t("items.price")}
            className="w-36 gap-1"
            error={priceError ? t(priceError) : undefined}
          >
            <Input
              id="branch-price-amount"
              inputMode="decimal"
              dir="ltr"
              value={price}
              onChange={(event) => setPrice(event.target.value)}
            />
          </FormField>
          <Button
            variant="outline"
            disabled={branchPrice.isPending}
            onClick={() => {
              void addBranchPrice();
            }}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("prices.setBranchPrice")}
          </Button>
        </div>
      </Section>
    </div>
  );
}
