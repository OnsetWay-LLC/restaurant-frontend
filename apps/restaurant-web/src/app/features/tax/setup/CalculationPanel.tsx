import {
  useState,
} from "react";

import {
  Calculator,
  Radio,
  Save,
  TriangleAlert,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  InfoBanner,
  SectionCard,
  Select,
  SelectableCardGroup,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  errorCode,
} from "../tax-logic";

import {
  usePutChannel,
  usePutTaxSettings,
  useTaxChannels,
  useTaxGroups,
  useTaxSettings,
} from "../tax.queries";

import type {
  TaxBasis,
  TaxChannel,
} from "../tax.types";

/*
 * ==========================================
 * HOW TAX IS WORKED OUT (§2, §5)
 * ==========================================
 *
 * - basis: the item's group (item → its
 *   category) or the channel's group
 * - prices include tax or tax goes on top.
 *   Once set, changing it changes what the
 *   customer pays: the server asks for a
 *   confirmation (409 PRICE_MODE_
 *   CONFIRMATION_REQUIRED) and we ask the
 *   owner, then send it again confirmed.
 * - channel basis: one group per channel; a
 *   channel without one can't sell.
 */
const NONE = "__none__";

function ChannelGroups({
  canConfigure,
}: {
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const channels =
    useTaxChannels();

  const groups =
    useTaxGroups();

  const put =
    usePutChannel();

  const errorToast =
    useErrorToast();

  const [
    saving,
    setSaving,
  ] =
    useState<TaxChannel | null>(null);

  const active =
    (groups.data ?? []).filter((group) => group.isActive);

  if (channels.isPending || groups.isPending) {
    return <Skeleton className="h-48 w-full" />;
  }

  return (
    <ul className="divide-y divide-border">
      {(channels.data ?? []).map((row) => {
        const inactive = row.groupId !== null && row.groupActive === false;

        return (
          <li
            key={row.channel}
            className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center"
          >
            <div className="min-w-0 flex-1">
              <p className="font-medium text-fg">{t(`channels.${row.channel}`)}</p>
              {row.groupId === null ? (
                <p className="type-caption text-warning">{t("calculation.channelMissing")}</p>
              ) : inactive ? (
                <p className="type-caption text-danger">{t("calculation.channelInactive", { name: row.groupName ?? row.groupCode })}</p>
              ) : null}
            </div>
            <div className="sm:w-72">
              <Select
                aria-label={t(`channels.${row.channel}`)}
                dir={i18n.dir()}
                disabled={!canConfigure || saving === row.channel}
                value={row.groupId ?? NONE}
                isInvalid={row.groupId === null || inactive}
                onValueChange={(value) => {
                  setSaving(row.channel);
                  put
                    .mutateAsync({ channel: row.channel, groupId: value === NONE ? null : value })
                    .then(() => toast.success(t("calculation.channelSaved", { channel: t(`channels.${row.channel}`) })))
                    .catch(errorToast)
                    .finally(() => setSaving(null));
                }}
                options={[
                  { value: NONE, label: t("calculation.noGroup") },
                  ...active.map((group) => ({ value: group.id, label: `${group.name} · ${group.code}` })),
                  ...(inactive && row.groupId ? [{ value: row.groupId, label: `${row.groupName ?? row.groupCode} (${t("groups.inactive")})`, disabled: true }] : []),
                ]}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function CalculationPanel({
  canConfigure,
}: {
  canConfigure: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const settings =
    useTaxSettings();

  const put =
    usePutTaxSettings();

  const errorToast =
    useErrorToast();

  const [
    basis,
    setBasis,
  ] =
    useState<TaxBasis | null | undefined>(undefined);

  const [
    inclusive,
    setInclusive,
  ] =
    useState<"yes" | "no" | undefined>(undefined);

  const [
    confirming,
    setConfirming,
  ] =
    useState(false);

  if (settings.isPending || !settings.data) {
    return <Skeleton className="h-72 w-full" />;
  }

  const current =
    settings.data;

  const shownBasis =
    basis === undefined ? current.taxBasis : basis;

  const currentInclusive =
    current.priceIncludesTax === null ? undefined : current.priceIncludesTax ? "yes" : "no";

  const shownInclusive =
    inclusive ?? currentInclusive;

  const basisChanged =
    basis !== undefined && basis !== current.taxBasis;

  const priceChanged =
    inclusive !== undefined && inclusive !== currentInclusive;

  const save =
    async (confirm: boolean) => {
      await put.mutateAsync({
        ...(basisChanged ? { tax_basis: basis } : {}),
        ...(priceChanged ? { price_includes_tax: inclusive === "yes", ...(confirm ? { confirm_price_mode_change: true as const } : {}) } : {}),
      });
      setBasis(undefined);
      setInclusive(undefined);
      toast.success(t("calculation.saved"));
    };

  return (
    <div className="space-y-4">
      <SectionCard
        title={t("calculation.basisTitle")}
        icon={<Calculator />}
      >
        <p className="mb-3 type-caption text-fg-muted">{t("calculation.basisHint")}</p>
        <SelectableCardGroup
          aria-label={t("calculation.basisTitle")}
          dir={i18n.dir()}
          value={shownBasis ?? ""}
          isInvalid={shownBasis === null}
          onValueChange={(value) => canConfigure && setBasis(value as TaxBasis)}
          options={(["item", "channel"] as const).map((value) => ({
            value,
            title: t(`calculation.basis.${value}.title`),
            description: t(`calculation.basis.${value}.description`),
            disabled: !canConfigure,
          }))}
        />
      </SectionCard>

      <SectionCard
        title={t("calculation.priceTitle")}
        icon={<Calculator />}
      >
        <p className="mb-3 type-caption text-fg-muted">{t("calculation.priceHint")}</p>
        <SelectableCardGroup
          aria-label={t("calculation.priceTitle")}
          dir={i18n.dir()}
          value={shownInclusive ?? ""}
          isInvalid={shownInclusive === undefined}
          onValueChange={(value) => canConfigure && setInclusive(value as "yes" | "no")}
          options={(["yes", "no"] as const).map((value) => ({
            value,
            title: t(`calculation.price.${value}.title`),
            description: t(`calculation.price.${value}.description`),
            disabled: !canConfigure,
          }))}
        />
        {priceChanged && currentInclusive !== undefined && (
          <InfoBanner
            className="mt-3"
            tone="warning"
            icon={<TriangleAlert />}
            title={t("calculation.priceChangeWarning")}
          />
        )}
      </SectionCard>

      {canConfigure && (basisChanged || priceChanged) && (
        <div className="flex justify-end gap-2">
          <Button
            variant="ghost"
            onClick={() => {
              setBasis(undefined);
              setInclusive(undefined);
            }}
          >
            {t("form.discard")}
          </Button>
          <Button
            disabled={put.isPending}
            onClick={() => {
              save(false).catch((error: unknown) => {
                if (errorCode(error) === "PRICE_MODE_CONFIRMATION_REQUIRED") {
                  setConfirming(true);
                } else {
                  errorToast(error);
                }
              });
            }}
          >
            <Save
              aria-hidden="true"
              className="size-4"
            />
            {put.isPending ? t("form.saving") : t("form.save")}
          </Button>
        </div>
      )}

      {current.taxBasis === "channel" && (
        <SectionCard
          title={t("calculation.channelsTitle")}
          icon={<Radio />}
          actions={<Badge variant="info">{t("calculation.basis.channel.title")}</Badge>}
        >
          <p className="type-caption text-fg-muted">{t("calculation.channelsHint")}</p>
          <ChannelGroups canConfigure={canConfigure} />
        </SectionCard>
      )}

      {confirming && (
        <ConfirmDialog
          open
          onOpenChange={setConfirming}
          title={t("calculation.confirmTitle")}
          description={t(inclusive === "yes" ? "calculation.confirmToInclusive" : "calculation.confirmToExclusive")}
          cancelLabel={t("form.back")}
          confirmLabel={t("calculation.confirm")}
          confirmLoadingLabel={t("form.saving")}
          confirmVariant="primary"
          onConfirm={() => save(true)}
          onConfirmError={errorToast}
        />
      )}
    </div>
  );
}
