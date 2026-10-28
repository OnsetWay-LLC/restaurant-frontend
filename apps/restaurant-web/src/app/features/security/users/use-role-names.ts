import {
  useMemo,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useRoleCatalog,
} from "./users.queries";

import {
  roleLabel,
} from "../roles/role-logic";

/*
 * ==========================================
 * ROLE CODE → READABLE NAME
 * ==========================================
 *
 * The users list returns role CODES
 * ("BRANCH_MANAGER"). With sec.permission.view
 * we show names from GET /security/roles
 * ("Branch manager"); without it, a tidied
 * code ("Branch Manager").
 */
function prettifyCode(code: string): string {
  return code
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export function useRoleNames(): (code: string) => string {
  const canViewRoles = useCan("sec.permission.view");

  const { data: roles } = useRoleCatalog(canViewRoles);

  const names = useMemo(
    () => new Map((roles ?? []).map((role) => [role.code, roleLabel(role)])),
    [roles],
  );

  return (code: string) =>
    names.get(code) ?? roleLabel({ code, name: prettifyCode(code) });
}
