import {
  useMemo,
} from "react";

import {
  createSampleMenu,
} from "@onsetway/menu-renderer";

import type {
  BranchMenuDto,
} from "@onsetway/menu-renderer";

import {
  useBrandingPage,
} from "../branding-page-context";

/*
 * The preview's sample menu, in the
 * restaurant's languages and currency, with
 * the "build your own" dishes the owner
 * offers (none when that's turned off). The
 * same object while those stay the same, so
 * the live menu doesn't redraw (and replay
 * its card animations) on every keystroke.
 */
export function useSampleMenu(languages: readonly string[], fallbackLanguage: string, currency: string): BranchMenuDto {
  const { branding } = useBrandingPage();
  const key = (languages.length ? languages : [fallbackLanguage]).join(",");
  const builders = JSON.stringify(branding.digital.builder ? branding.digital.builders : {});

  return useMemo(() => createSampleMenu({ menuLanguages: key.split(","), currencyCode: currency, builders: JSON.parse(builders) }), [key, currency, builders]);
}
