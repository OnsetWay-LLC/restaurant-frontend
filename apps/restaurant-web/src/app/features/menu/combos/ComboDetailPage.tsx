import {
  useMemo,
  useState,
} from "react";

import {
  Archive,
  ArchiveRestore,
  CirclePause,
  Coins,
  PencilLine,
  Receipt,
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
  ItemPricesTab,
} from "../items/ItemPricesTab";

import {
  ItemTaxTab,
} from "../items/ItemTaxTab";

import {
  MNU,
  pickName,
} from "../menu-common";

import {
  useMenuLanguages,
} from "../use-menu-languages";

import {
  ComboForm,
} from "./ComboForm";

import {
  COMBO,
  COMBO_STATUS_TONE,
  scheduleToEdit,
  useCombo,
  useComboSchedule,
  useComboStatus,
  valuesFromCombo,
  type ComboStatus,
} from "./combos";

/*
 * ==========================================
 * COMBO — /menu/combos/:id
 * ==========================================
 *
 * Details (the same form as adding), then the
 * prices per channel / branch and tax per
 * channel — the same endpoints as an item's
 * (Menu v2.0 §2.11).
 */
export function ComboDetailPage() {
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

  const languages =
    useMenuLanguages();

  const combo =
    useCombo(id);

  const schedule =
    useComboSchedule(id);

  const status =
    useComboStatus();

  const canUpdate =
    useCan(COMBO.update);

  const canPrice =
    useCan(MNU.price);

  const canTax =
    useCan(MNU.tax);

  const [
    version,
    setVersion,
  ] =
    useState(0);

  const [
    confirm,
    setConfirm,
  ] =
    useState(false);

  const data =
    combo.data;

  const primary =
    languages[0] ?? "ar";

  const initial =
    useMemo(
      () => (data && schedule.data ? valuesFromCombo(data, scheduleToEdit(schedule.data), primary, (path) => mediaUrl(path, apiMediaBase()) ?? path) : null),
      [data, schedule.data, primary],
    );

  const notFound =
    (combo.error as { response?: { status?: number } } | null)?.response?.status === 404;

  const changeStatus =
    async (next: ComboStatus) => {
      try {
        await status.mutateAsync({ id, status: next });
        toast.success(t(`combos.statusChanged.${next}`));
        setVersion((value) => value + 1);
      } catch (error) {
        showError(error);
      }
    };

  const current =
    data?.status;

  const name =
    data ? pickName(data, language, primary) : "";

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : combo.isError || schedule.isError ? "error" : combo.isPending || schedule.isPending || !initial ? "loading" : "ready"}
        error={combo.error ?? schedule.error}
        onRetry={() => {
          void combo.refetch();
          void schedule.refetch();
        }}
        back={{ to: "/menu/combos", label: t("combos.back") }}
        header={{
          title: <bdi>{name}</bdi>,
          avatarName: name || undefined,
          avatarSrc: data?.image_url ? (mediaUrl(data.image_url, apiMediaBase()) ?? undefined) : undefined,
          subtitle: data ? t("combos.slotsSummary", { count: data.slots.length }) : undefined,
          status: current ? <Badge variant={COMBO_STATUS_TONE[current]}>{t(`items.statuses.${current}`)}</Badge> : undefined,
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
                  onClick={() => setConfirm(true)}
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
            {current === "archived" && <InfoBanner tone="warning" title={t("combos.archivedNotice")} />}
            {current === "inactive" && <InfoBanner tone="info" title={t("combos.pausedNotice")} />}
          </>
        }
        tabsLabel={t("combos.tabsLabel")}
        tabs={[
          {
            value: "details",
            label: t("items.tabs.details"),
            icon: <PencilLine />,
            content: initial && data ? (
              <ComboForm
                key={`${data.id}-${version}`}
                initial={initial}
                status={data.status}
                readOnly={!canUpdate || data.status === "archived"}
                onSaved={() => setVersion((value) => value + 1)}
              />
            ) : null,
          },
          {
            value: "prices",
            label: t("items.tabs.prices"),
            icon: <Coins />,
            hidden: !canPrice,
            content: data ? (
              <ItemPricesTab
                item={{ id: data.id, is_open_price: false, base_currency: data.base_currency }}
                owner="/menu/combos"
                missingHint={(currencies) => t("combos.missingCurrencies", { currencies })}
              />
            ) : null,
          },
          {
            value: "tax",
            label: t("items.tabs.tax"),
            icon: <Receipt />,
            hidden: !canTax,
            content: data ? (
              <ItemTaxTab
                item={{ id: data.id }}
                owner="/menu/combos"
                fallbackLabel={t("combos.taxUseCombo")}
                hint={(group) => t("combos.taxHint", { name: group })}
              />
            ) : null,
          },
        ]}
      />

      {confirm && (
        <ConfirmDialog
          open
          onOpenChange={() => setConfirm(false)}
          title={t("combos.archiveTitle")}
          description={t("combos.archiveDescription")}
          cancelLabel={t("shared.cancel")}
          confirmLabel={t("items.archive")}
          confirmLoadingLabel={t("shared.saving")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await status.mutateAsync({ id, status: "archived" });
            toast.success(t("combos.statusChanged.archived"));
            setVersion((value) => value + 1);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
