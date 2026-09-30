import {
  useLocation,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  SegmentedControl,
} from "@onsetway/ui";

import {
  UOM,
} from "../../../inventory/inventory-permissions";

const UNITS = "/settings/uom/units";

const CATEGORIES = "/settings/uom/categories";

/*
 * Units ⇄ Categories: two pages of one
 * settings area (UOM §20), switched like
 * tabs. Hidden when only one is allowed.
 */
export function UomSettingsTabs() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/uom",
    );

  const navigate =
    useNavigate();

  const {
    pathname,
  } =
    useLocation();

  const canUnits =
    useCan(UOM.unitView);

  const canCategories =
    useCan(UOM.categoryView);

  if (
    !canUnits ||
    !canCategories
  ) {
    return null;
  }

  return (
    <div className="w-full sm:w-96">
      <SegmentedControl
        aria-label={t(
          "settings.tabsLabel",
        )}
        dir={i18n.dir()}
        value={
          pathname.endsWith(
            "/categories",
          )
            ? CATEGORIES
            : UNITS
        }
        onValueChange={(to) =>
          navigate(to)
        }
        options={[
          {
            value: UNITS,
            label: t(
              "settings.tabs.units",
            ),
          },
          {
            value: CATEGORIES,
            label: t(
              "settings.tabs.categories",
            ),
          },
        ]}
      />
    </div>
  );
}
