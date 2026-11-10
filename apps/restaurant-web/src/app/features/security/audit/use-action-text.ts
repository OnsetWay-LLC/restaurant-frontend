import {
  useTranslation,
} from "@onsetway/i18n";

import {
  describeAction,
  humanize,
} from "./audit-logic";

/*
 * An audit action in words: "Security › Roles ›
 * Permissions — Changed".
 */
export function useActionText() {
  const { t } = useTranslation("restaurant/security");

  return (action: string) => {
    const { area, things, verb } = describeAction(action);
    const what = [area, ...things].filter(Boolean).map((part) => t(`audit.things.${part}`, { defaultValue: humanize(part) }));

    return [what.join(" › "), verb ? t(`audit.verbs.${verb}`, { defaultValue: humanize(verb) }) : ""].filter(Boolean).join(" — ");
  };
}
