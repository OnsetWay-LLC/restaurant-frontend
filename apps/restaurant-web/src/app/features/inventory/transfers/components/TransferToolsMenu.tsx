import {
  BadgePercent,
  Coins,
  Hourglass,
  Lightbulb,
  Repeat,
  Settings2,
} from "lucide-react";

import {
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
  RowActionsMenu,
  type RowActionItem,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../../../lib/use-head-office-can";

import {
  TRF,
} from "../../inventory-permissions";

/*
 * ==========================================
 * MORE TRANSFER TOOLS (⋯)
 * ==========================================
 *
 * W4 §2–§6 pages, each behind its code:
 * stuck transfers, suggestions, recurring,
 * pricing, Due-To / Due-From, settings (head
 * office). Hidden when none is allowed.
 */
export function TransferToolsMenu() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const navigate =
    useNavigate();

  const can = {
    pending:
      useCan(TRF.pendingVarianceView),
    suggestions:
      useCan(TRF.suggestionView),
    recurring:
      useCan(TRF.recurringView),
    pricing:
      useCan(TRF.pricingView),
    intercompany:
      useCan(TRF.intercompanyView),
    settings:
      useHeadOfficeCan(TRF.settingsView),
  };

  const entries: (RowActionItem & { allowed: boolean })[] = [
    {
      id: "pending",
      allowed: can.pending,
      label: t("pendingVariances.title"),
      icon: <Hourglass />,
      onSelect: () => navigate("/inventory/transfers/pending-variances"),
    },
    {
      id: "suggestions",
      allowed: can.suggestions,
      label: t("suggestions.title"),
      icon: <Lightbulb />,
      onSelect: () => navigate("/inventory/transfers/suggestions"),
    },
    {
      id: "recurring",
      allowed: can.recurring,
      label: t("recurring.title"),
      icon: <Repeat />,
      onSelect: () => navigate("/inventory/transfers/recurring"),
    },
    {
      id: "pricing",
      allowed: can.pricing,
      label: t("transferPricing.title"),
      icon: <BadgePercent />,
      separatorBefore: true,
      onSelect: () => navigate("/inventory/transfers/pricing"),
    },
    {
      id: "intercompany",
      allowed: can.intercompany,
      label: t("intercompany.title"),
      icon: <Coins />,
      onSelect: () => navigate("/inventory/transfers/intercompany"),
    },
    {
      id: "settings",
      allowed: can.settings,
      label: t("transferSettings.title"),
      icon: <Settings2 />,
      separatorBefore: true,
      onSelect: () => navigate("/inventory/transfers/settings"),
    },
  ];

  const items =
    entries
      .filter(
        (entry) =>
          entry.allowed,
      )
      .map(
        (entry, index): RowActionItem => ({
          id: entry.id,
          label: entry.label,
          icon: entry.icon,
          onSelect: entry.onSelect,
          separatorBefore:
            index > 0 &&
            Boolean(entry.separatorBefore),
        }),
      );

  return (
    <RowActionsMenu
      items={items}
      label={t("transferAdmin.moreTools")}
      dir={i18n.dir()}
      className="size-10"
    />
  );
}
