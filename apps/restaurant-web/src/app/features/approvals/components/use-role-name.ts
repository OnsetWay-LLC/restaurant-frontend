import {
  useCallback,
} from "react";

import {
  i18n,
} from "@onsetway/i18n";

import {
  roleLabel,
} from "../../security/roles/role-logic";

import {
  useRoleCatalog,
} from "../../security/users/users.queries";

/*
 * A role's name from its code (levels list
 * role codes): the restaurant's own roles by
 * their name, the ready-made ones in the
 * user's language. Codes are never shown.
 * People who can't read the role list still
 * see the ready-made names.
 */
export function useRoleName(enabled = true) {
  const roles =
    useRoleCatalog(enabled);

  return useCallback(
    (code: string) => {
      const role = roles.data?.find((entry) => entry.code === code);

      if (role) {
        return roleLabel(role);
      }

      return i18n.t(`systemRoles.${code}.name`, {
        ns: "restaurant/roles",
        defaultValue: i18n.t("roleFallback", { ns: "restaurant/approvals" }),
      });
    },
    [roles.data],
  );
}
