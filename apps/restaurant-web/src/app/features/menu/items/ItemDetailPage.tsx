import {
  useMemo,
  useState,
} from "react";

import {
  Archive,
  ArchiveRestore,
  ChefHat,
  CirclePause,
  Coins,
  PencilLine,
  Receipt,
  Store,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  mediaUrl,
} from "@onsetway/menu-renderer";

import {
  Badge,
  Button,
  ConfirmDialog,
  InfoBanner,
  toast,
} from "@onsetway/ui";

import {
  apiMediaBase,
} from "../../../lib/media-base";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  MNU,
  pickName,
} from "../menu-common";

import {
  ItemBranchTab,
} from "./ItemBranchTab";

import {
  ItemForm,
} from "./ItemForm";

import {
  ItemPricesTab,
} from "./ItemPricesTab";

import {
  ItemRecipeTab,
} from "./ItemRecipeTab";

import {
  ItemTaxTab,
} from "./ItemTaxTab";

import {
  scheduleToEdit,
  STATUS_TONE,
  useItem,
  useItemSchedule,
  useItemStatus,
  valuesFromItem,
  type ItemStatus,
} from "./items";

/*
 * ==========================================
 * MENU ITEM — /menu/items/:id
 * ==========================================
 *
 * Details (the same form as adding), then what
 * only an existing item has: prices per channel
 * and branch, tax per channel, and how each
 * branch is selling it (86, own hours, add-ons
 * turned off there).
 */
export function ItemDetailPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const {
    id = "",
  } =
    useParams();

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const item =
    useItem(id);

  const schedule =
    useItemSchedule(id);

  const status =
    useItemStatus();

  const canUpdate =
    useCan(MNU.itemUpdate);

  const canPrice =
    useCan(MNU.price);

  const canTax =
    useCan(MNU.tax);

  const canRecipes =
    useCan("rcp.recipe.view");

  const [
    version,
    setVersion,
  ] =
    useState(0);

  const [
    confirm,
    setConfirm,
  ] =
    useState<ItemStatus | null>(null);

  const data =
    item.data;

  /*
   * Rebuilt after each save, so the form starts
   * again from what the server now has.
   */
  const initial =
    useMemo(
      () => (data && schedule.data ? valuesFromItem(data, scheduleToEdit(schedule.data), (path) => mediaUrl(path, apiMediaBase()) ?? path) : null),
      [data, schedule.data],
    );

  const notFound =
    (item.error as { response?: { status?: number } } | null)?.response?.status === 404;

  const loading =
    item.isPending || schedule.isPending;

  const changeStatus =
    async (next: ItemStatus) => {
      try {
        await status.mutateAsync({ id, status: next });
        toast.success(t(`items.statusChanged.${next}`));
        setVersion((value) => value + 1);
      } catch (error) {
        showError(error);
      }
    };

  const current =
    data?.status;

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : item.isError || schedule.isError ? "error" : loading || !initial ? "loading" : "ready"}
        error={item.error ?? schedule.error}
        onRetry={() => {
          void item.refetch();
          void schedule.refetch();
        }}
        back={{ to: "/menu/items", label: t("items.back") }}
        header={{
          title: data ? <bdi>{pickName(data, language)}</bdi> : "",
          avatarName: data ? pickName(data, language) : undefined,
          avatarSrc: data?.image_url ? (mediaUrl(data.image_url, apiMediaBase()) ?? undefined) : undefined,
          subtitle: data ? <bdi>{[data.category_name, data.sku].filter(Boolean).join(" · ")}</bdi> : undefined,
          status: current ? <Badge variant={STATUS_TONE[current]}>{t(`items.statuses.${current}`)}</Badge> : undefined,
          actions: canUpdate && current ? (
            <div className="flex flex-wrap gap-2">
              {current === "active" && (
                <Button
                  variant="outline"
                  disabled={status.isPending}
                  onClick={() => {
                    void changeStatus("inactive");
                  }}
                >
                  <CirclePause
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("items.pause")}
                </Button>
              )}
              {current === "archived" ? (
                <Button
                  variant="outline"
                  disabled={status.isPending}
                  onClick={() => {
                    void changeStatus("draft");
                  }}
                >
                  <ArchiveRestore
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("items.restore")}
                </Button>
              ) : (
                <Button
                  variant="destructive-outline"
                  disabled={status.isPending}
                  onClick={() => setConfirm("archived")}
                >
                  <Archive
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("items.archive")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          <>
            {current === "archived" && <InfoBanner tone="warning" title={t("items.archivedNotice")} />}
            {current === "inactive" && <InfoBanner tone="info" title={t("items.pausedNotice")} />}
            {data?.warnings?.includes("SIMILAR_NAME_EXISTS") && <InfoBanner tone="info" title={t("items.similarName")} />}
          </>
        }
        tabsLabel={t("items.tabsLabel")}
        tabs={[
          {
            value: "details",
            label: t("items.tabs.details"),
            icon: <PencilLine />,
            content: initial && data ? (
              <ItemForm
                key={`${data.id}-${version}`}
                initial={initial}
                status={data.status}
                readOnly={!canUpdate}
                onSaved={() => setVersion((value) => value + 1)}
              />
            ) : null,
          },
          {
            value: "prices",
            label: t("items.tabs.prices"),
            icon: <Coins />,
            hidden: !canPrice,
            content: data ? <ItemPricesTab item={data} /> : null,
          },
          {
            value: "tax",
            label: t("items.tabs.tax"),
            icon: <Receipt />,
            hidden: !canTax,
            content: data ? <ItemTaxTab item={data} /> : null,
          },
          {
            value: "branches",
            label: t("items.tabs.branches"),
            icon: <Store />,
            content: data ? <ItemBranchTab item={data} /> : null,
          },
          {
            value: "recipe",
            label: t("items.tabs.recipe"),
            icon: <ChefHat />,
            hidden: !canRecipes,
            content: data ? <ItemRecipeTab item={data} /> : null,
          },
        ]}
      />

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirm(null)}
          title={t("items.archiveTitle")}
          description={t("items.archiveDescription")}
          cancelLabel={t("shared.cancel")}
          confirmLabel={t("items.archive")}
          confirmLoadingLabel={t("shared.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await status.mutateAsync({ id, status: "archived" });
            toast.success(t("items.statusChanged.archived"));
            setVersion((value) => value + 1);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
