import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../../lib/money";

import {
  cellKind,
  humanize,
} from "./settlement-logic";

/*
 * Labels and value text for free-shape
 * settlement replies.
 */
export function useFieldLabel() {
  const { t } = useTranslation("restaurant/delivery");

  return (key: string) => t(`settlement.fields.${key}`, { defaultValue: humanize(key) });
}

export function useDiffLabel() {
  const { t } = useTranslation("restaurant/delivery");

  return (type: string) => t(`settlement.diff.${type}`, { defaultValue: t("settlement.diff.other") });
}

/*
 * A value as text: money, dates, yes/no.
 */
export function useCellText() {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const locale = i18n.resolvedLanguage ?? "en";

  return (key: string, value: unknown): string => {
    if (value === null || value === undefined || value === "") return "—";

    switch (cellKind(key, value)) {
      case "money":
        return money.format(value as string);
      case "bool":
        return value ? t("settlement.yes") : t("settlement.no");
      case "date":
        return String(value).length <= 10 ? formatDay(String(value), locale) : formatDateTime(String(value), locale);
      case "count":
        return new Intl.NumberFormat(locale).format(Number(value));
      default:
        return String(value);
    }
  };
}
