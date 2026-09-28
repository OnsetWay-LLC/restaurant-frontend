import {
  ChefHat,
  Store,
  UtensilsCrossed,
} from "lucide-react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  AppAccessCard,
} from "@onsetway/ui";

import {
  APP_CODES,
  appAccessState,
  type AppCode,
  type PermissionValues,
} from "./permission-model";

const APP_ICON: Record<AppCode, typeof Store> = {
  restaurant: Store,
  pos: UtensilsCrossed,
  kds: ChefHat,
};

/*
 * ==========================================
 * APP ACCESS CARDS
 * ==========================================
 *
 * Restaurant / POS / Kitchen: can open or
 * not. With onToggle they become switches
 * (role editor).
 */
export function AppAccessGrid({
  values,
  inherited,
  onToggle,
  disabled,
}: {
  values: PermissionValues;
  inherited?: PermissionValues;
  onToggle?: (app: AppCode, enabled: boolean) => void;
  disabled?: boolean;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/permissions",
    );

  return (
    <div className="grid gap-3 md:grid-cols-3">
      {APP_CODES.map((app) => {
        const Icon =
          APP_ICON[app];

        const state =
          appAccessState(
            app,
            values,
            inherited,
          );

        return (
          <AppAccessCard
            key={app}
            icon={<Icon />}
            title={t(
              `apps.${app}.title`,
            )}
            description={t(
              `apps.${app}.description`,
            )}
            state={state}
            statusLabel={t(
              `appStatus.${state}`,
            )}
            disabled={disabled}
            onToggle={
              onToggle
                ? (enabled) =>
                    onToggle(
                      app,
                      enabled,
                    )
                : undefined
            }
          />
        );
      })}
    </div>
  );
}
