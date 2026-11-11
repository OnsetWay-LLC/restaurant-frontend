import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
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
  useTaxGroups,
} from "../../tax/tax.queries";

import {
  Section,
} from "../menu-ui";

import {
  useChannelTax,
  useItemTax,
  type MenuOwner,
} from "./item-extras";

import {
  SALES_CHANNELS,
  type MenuItemDetail,
} from "./items";

const DEFAULT = "default";

/*
 * ==========================================
 * ITEM — TAX PER CHANNEL (§7)
 * ==========================================
 *
 * A channel without its own tax group uses the
 * item's. Each choice saves at once.
 */
export function ItemTaxTab({
  item,
  owner,
  fallbackLabel,
  hint,
}: {
  item: Pick<MenuItemDetail, "id">;
  owner?: MenuOwner;

  /*
   * The "no group of its own" choice (combos:
   * "use the combo's").
   */
  fallbackLabel?: string;
  hint?: (name: string) => string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const showError =
    useErrorToast();

  const tax =
    useItemTax(item.id, owner);

  const groups =
    useTaxGroups();

  const save =
    useChannelTax();

  if (tax.isPending) return <Skeleton className="h-64 w-full" />;

  if (tax.isError) {
    return (
      <QueryErrorState
        error={tax.error}
        onRetry={() => {
          void tax.refetch();
        }}
      />
    );
  }

  const nameOf =
    (code: string | null) => (code ? (groups.data ?? []).find((group) => group.code === code)?.name ?? code : t("tax.none"));

  const fallback =
    tax.data.default_tax_group_code;

  return (
    <Section
      title={t("tax.title")}
      description={hint ? hint(nameOf(fallback)) : t("tax.hint", { name: nameOf(fallback) })}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("prices.channel")}</TableHead>
              <TableHead>{t("tax.group")}</TableHead>
              <TableHead>{t("tax.applies")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {SALES_CHANNELS.map((channel) => {
              const row = tax.data.channels.find((other) => other.channel === channel);
              const own = row?.tax_group_code ?? null;

              return (
                <TableRow key={channel}>
                  <TableCell className="font-semibold text-fg">{t(`items.channels.${channel}`)}</TableCell>
                  <TableCell>
                    <Select
                      aria-label={t("tax.channelGroup", { channel: t(`items.channels.${channel}`) })}
                      dir={i18n.dir()}
                      value={own ?? DEFAULT}
                      disabled={save.isPending}
                      onValueChange={(value) => {
                        const code = value === DEFAULT ? null : value;

                        if (code === own) return;

                        void save
                          .mutateAsync({ id: item.id, channel, code, base: owner })
                          .then(() => toast.success(t("tax.saved")))
                          .catch(showError);
                      }}
                      options={[
                        { value: DEFAULT, label: fallbackLabel ?? t("tax.useItems") },
                        ...(groups.data ?? []).filter((group) => group.isActive || group.code === own).map((group) => ({ value: group.code, label: group.name })),
                      ]}
                    />
                  </TableCell>
                  <TableCell>{nameOf(row?.effective_tax_group_code ?? fallback)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
    </Section>
  );
}
