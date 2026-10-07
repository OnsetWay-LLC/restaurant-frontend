import {
  useCallback,
} from "react";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  systemTypeKey,
} from "./voucher-logic";

/*
 * A voucher type's name for people: the
 * ready-made ones in the user's language
 * (unless the owner renamed them), the
 * owner's own types as typed.
 */
export function useVoucherTypeLabel() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  return useCallback(
    (type: { code: string; name: string; isSystem?: boolean }) => {
      const key =
        systemTypeKey(type);

      return key
        ? t(`vouchers.systemTypes.${key}`, {
            defaultValue: type.name,
          })
        : type.name;
    },
    [t],
  );
}
