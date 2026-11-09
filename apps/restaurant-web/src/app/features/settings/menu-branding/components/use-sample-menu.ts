import {
  useMemo,
} from "react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  useCan,
} from "@onsetway/access-control";

import {
  getApiClient,
} from "@onsetway/api-client";

import {
  createSampleMenu,
} from "@onsetway/menu-renderer";

import type {
  BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  ALL_BRANCHES,
} from "../../../../branch/branch.types";

import {
  useBranchContext,
} from "../../../../branch/branch-context";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * Whether a menu has anything a guest could see.
 */
export function hasItems(menu: Pick<BranchMenuDto, "categories"> | null | undefined): boolean {
  const walk = (categories: BranchMenuDto["categories"]): boolean => categories.some((category) => category.items.length > 0 || walk(category.children ?? []));

  return Boolean(menu && walk(menu.categories));
}

/*
 * The restaurant's own published items, as the QR
 * menu of the branch in view (or the first one)
 * gets them (Menu v2.0 §2.14). Null until there
 * is at least one, or without the right to read
 * the menu.
 */
export function useRealMenu(): { menu: BranchMenuDto | null; branchName: string } {
  const canView = useCan("mnu.item.view");
  const { branches, selectedBranchId } = useBranchContext();
  const branch = branches.find((row) => row.id === selectedBranchId && selectedBranchId !== ALL_BRANCHES) ?? branches[0];

  const query = useQuery({
    queryKey: ["menu", "branch-menu", branch?.id, "qr_order"],
    queryFn: async () => (await getApiClient().get<BranchMenuDto>("/menu/branch-menu", { params: { branch_id: branch?.id, channel: "qr_order" } })).data,
    enabled: canView && Boolean(branch),
    retry: false,
  });

  return { menu: hasItems(query.data) ? (query.data ?? null) : null, branchName: branch?.name ?? "" };
}

/*
 * The preview's menu: the restaurant's real items
 * once it has some, else a sample in its
 * languages and currency, with the "build your
 * own" dishes the owner offers (none when that's
 * turned off). The same object while those stay
 * the same, so the live menu doesn't redraw (and
 * replay its card animations) on every keystroke.
 */
export function useSampleMenu(languages: readonly string[], fallbackLanguage: string, currency: string): BranchMenuDto {
  const { branding } = useBrandingPage();
  const real = useRealMenu().menu;
  const key = (languages.length ? languages : [fallbackLanguage]).join(",");
  const builders = JSON.stringify(branding.digital.builder ? branding.digital.builders : {});

  const sample = useMemo(() => createSampleMenu({ menuLanguages: key.split(","), currencyCode: currency, builders: JSON.parse(builders) }), [key, currency, builders]);

  return real ?? sample;
}
