import {
  useTranslation,
} from "@onsetway/i18n";

import type {
  Automation,
} from "./marketing-common";

import {
  CHANNELS,
} from "./marketing-logic";

/*
 * ==========================================
 * MARKETING — SMALL TEXT HOOKS
 * ==========================================
 */
export function useChannelOptions() {
  const { t } = useTranslation("restaurant/marketing");

  return CHANNELS.map((channel) => ({ value: channel, label: t(`channels.${channel}`) }));
}

/*
 * "Birthday in 3 days", "away for 60 days"…
 */
export function useTriggerLine() {
  const { t } = useTranslation("restaurant/marketing");

  return (row: Pick<Automation, "trigger_type" | "trigger_config">) => {
    if (row.trigger_type === "birthday" || row.trigger_type === "anniversary") return t(`triggers.${row.trigger_type}Line`, { count: row.trigger_config?.days_before ?? 0 });
    if (row.trigger_type === "lapsed") return t("triggers.lapsedLine", { count: row.trigger_config?.inactive_days ?? 0 });

    return t(`triggers.${row.trigger_type}`);
  };
}
