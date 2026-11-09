import {
  ChefHat,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
  EmptyState,
  Skeleton,
} from "@onsetway/ui";

import {
  CostView,
} from "../../recipes/RecipeCostTab";

import {
  RCP,
  useRecipeCost,
  useRecipes,
} from "../../recipes/recipes-common";

import {
  VersionBadge,
} from "../../recipes/recipes-ui";

import {
  pickName,
  useMenuSettings,
} from "../menu-common";

import {
  Section,
} from "../menu-ui";

import type {
  MenuItemDetail,
} from "./items";

/*
 * ==========================================
 * ITEM — RECIPE (RCP §3, §8)
 * ==========================================
 *
 * The item's head-office recipe and what a
 * portion costs, with each branch's own copy.
 */
export function ItemRecipeTab({
  item,
}: {
  item: MenuItemDetail;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/recipes",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const canCreate =
    useCan(RCP.create);

  const settings =
    useMenuSettings();

  const recipes =
    useRecipes({ menu_item_id: item.id });

  const all =
    recipes.data ?? [];

  const main =
    all.find((row) => !row.branch_id);

  const copies =
    all.filter((row) => row.branch_id);

  const cost =
    useRecipeCost(main?.id ?? "");

  if (recipes.isPending) return <Skeleton className="h-48 w-full" />;

  if (recipes.isError) {
    return (
      <QueryErrorState
        error={recipes.error}
        onRetry={() => {
          void recipes.refetch();
        }}
      />
    );
  }

  if (!main) {
    return (
      <div className="rounded-card border border-border bg-surface py-10">
        <EmptyState
          icon={
            <ChefHat
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("itemTab.none")}
          description={t("itemTab.noneHint")}
          action={
            canCreate ? (
              <Link
                to={`/recipes?item=${item.id}&itemName=${encodeURIComponent(pickName(item, language))}`}
                className={buttonVariants({ variant: "primary" })}
              >
                {t("itemTab.create")}
              </Link>
            ) : undefined
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <Section
        title={main.name}
        aside={
          <Link
            to={`/recipes/${main.id}`}
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            {t("itemTab.open")}
          </Link>
        }
      >
        <div className="flex flex-wrap gap-2">
          {main.current_version_no !== null && (
            <VersionBadge
              status="approved"
              versionNo={main.current_version_no}
            />
          )}
          {main.open_version_no !== null && main.open_version_status && (
            <VersionBadge
              status={main.open_version_status}
              versionNo={main.open_version_no}
            />
          )}
        </div>
        {copies.length > 0 && (
          <p className="type-body-sm text-fg-secondary">
            {t("itemTab.copies", { branches: new Intl.ListFormat(language).format(copies.map((row) => row.branch_name ?? "")) })}
          </p>
        )}
      </Section>

      {cost.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : cost.isError ? (
        <QueryErrorState
          error={cost.error}
          onRetry={() => {
            void cost.refetch();
          }}
        />
      ) : (
        <CostView
          cost={cost.data}
          currency={cost.data.currency_code ?? settings.data?.base_currency ?? ""}
        />
      )}
    </div>
  );
}
