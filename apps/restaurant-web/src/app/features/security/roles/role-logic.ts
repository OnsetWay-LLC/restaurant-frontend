import {
  z,
} from "zod";

import {
  i18n,
} from "@onsetway/i18n";

import type {
  PermissionMatrixState,
} from "@onsetway/ui";

import {
  randomCode,
} from "../../../lib/random-code";

import type {
  EffectivePermission,
  Role,
} from "../users/users.types";

/*
 * ==========================================
 * ROLE FORM (POST /security/roles)
 * ==========================================
 *
 * The owner only names the role. The code
 * the contract requires is a technical ID:
 * we make it ourselves and never show it
 * (see generateRoleCode).
 * Messages are keys in restaurant/roles.
 */
export const ROLE_CODE_PATTERN = /^[A-Z][A-Z0-9_]{1,49}$/;

export const createRoleSchema = z.object({
  name: z.string().trim().min(1, "create.errors.nameRequired").max(100, "create.errors.tooLong"),
  description: z.string().trim().max(500, "create.errors.tooLong"),
  requiresMfa: z.boolean(),
  copyFromRoleId: z.string(),
});

export type CreateRoleFormValues = z.infer<typeof createRoleSchema>;

export const CREATE_ROLE_DEFAULTS: CreateRoleFormValues = {
  name: "",
  description: "",
  requiresMfa: false,
  copyFromRoleId: "",
};

/*
 * The hidden role code (the contract's
 * required, unique ID — UPPER_SNAKE_CASE):
 *   "POS Supervisor"  → POS_SUPERVISOR
 *   "مشرف صالة"       → ROLE_7K2M9Q (random)
 * attempt > 0 (the code was taken) adds a
 * random tail: POS_SUPERVISOR_4F7K.
 */
export function generateRoleCode(name: string, attempt = 0): string {
  const base = suggestRoleCode(name);

  if (base.length < 2) {
    return `ROLE_${randomCode(6)}`;
  }

  return attempt === 0 ? base : `${base.slice(0, 44)}_${randomCode(4)}`;
}

/*
 * "POS Supervisor" → "POS_SUPERVISOR".
 * Non-Latin names give "".
 */
export function suggestRoleCode(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "_")
    .replace(/^[_0-9]+|_+$/g, "")
    .slice(0, 50)
    .replace(/_+$/g, "");
}

/*
 * ==========================================
 * PERMISSIONS DRAFT (role editor)
 * ==========================================
 *
 * code → allow | deny. Codes the catalog
 * doesn't know are kept as they are: the
 * PUT replaces everything, so dropping them
 * would silently remove them.
 */
export type RoleDraft = ReadonlyMap<string, "allow" | "deny">;

export function draftFromRole(role: Pick<Role, "permissions">): Map<string, "allow" | "deny"> {
  return new Map(role.permissions.map((permission) => [permission.code, permission.effect]));
}

export function applyToDraft(
  draft: RoleDraft,
  codes: readonly string[],
  state: PermissionMatrixState,
): Map<string, "allow" | "deny"> {
  const next = new Map(draft);

  for (const code of codes) {
    if (state === "none") {
      next.delete(code);
    } else {
      next.set(code, state);
    }
  }

  return next;
}

/*
 * Every action on a resource needs its "view"
 * (no approving a transfer you can't open):
 * - allowing an action allows its view too,
 *   unless a parent role already gives it;
 * - taking view away (none or deny) takes away
 *   the row's other allowed actions. Denies
 *   stay — they still block.
 * Only for resources whose view exists in the
 * catalogue.
 */
export function applyWithViewRule(
  draft: RoleDraft,
  codes: readonly string[],
  state: PermissionMatrixState,
  catalogCodes: ReadonlySet<string>,
  inherited: RoleDraft = new Map(),
): { draft: Map<string, "allow" | "deny">; viewAdded: string[]; actionsRemoved: string[] } {
  const next = applyToDraft(draft, codes, state);
  const viewAdded: string[] = [];
  const actionsRemoved: string[] = [];

  const viewOf = (code: string) => `${code.slice(0, code.lastIndexOf("."))}.view`;

  for (const code of codes) {
    const view = viewOf(code);

    if (!catalogCodes.has(view)) continue;

    if (code !== view && state === "allow") {
      if (next.get(view) !== "allow" && inherited.get(view) !== "allow" && !viewAdded.includes(view)) {
        next.set(view, "allow");
        viewAdded.push(view);
      }
    }

    if (code === view && state !== "allow") {
      for (const [other, effect] of [...next]) {
        if (other !== view && effect === "allow" && !codes.includes(other) && viewOf(other) === view) {
          next.delete(other);
          actionsRemoved.push(other);
        }
      }
    }
  }

  return { draft: next, viewAdded, actionsRemoved };
}

export interface DraftChanges {
  added: string[];
  removed: string[];
  changed: string[];
  total: number;
}

export function diffDraft(original: RoleDraft, draft: RoleDraft): DraftChanges {
  const added: string[] = [];
  const removed: string[] = [];
  const changed: string[] = [];

  for (const [code, effect] of draft) {
    const before = original.get(code);

    if (!before) {
      added.push(code);
    } else if (before !== effect) {
      changed.push(code);
    }
  }

  for (const code of original.keys()) {
    if (!draft.has(code)) {
      removed.push(code);
    }
  }

  return {
    added: added.sort(),
    removed: removed.sort(),
    changed: changed.sort(),
    total: added.length + removed.length + changed.length,
  };
}

/*
 * The full set for PUT …/permissions.
 */
export function draftToPermissions(draft: RoleDraft): EffectivePermission[] {
  return [...draft.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([code, effect]) => ({ code, effect }));
}

/*
 * ==========================================
 * INHERITANCE (display only)
 * ==========================================
 *
 * The Backend computes inheritance
 * (rbac §22); we only SHOW what the parent
 * chain gives, so the owner isn't surprised.
 * Deny wins, like the Backend (§21).
 */
export function inheritedFromParents(
  role: Pick<Role, "id" | "parentRoleId">,
  roles: readonly Role[],
): Map<string, "allow" | "deny"> {
  const byId = new Map(roles.map((item) => [item.id, item]));
  const seen = new Set<string>([role.id]);
  const result = new Map<string, "allow" | "deny">();

  let parentId = role.parentRoleId;

  while (parentId && !seen.has(parentId)) {
    seen.add(parentId);

    const parent = byId.get(parentId);

    if (!parent) {
      break;
    }

    for (const permission of parent.permissions) {
      if (result.get(permission.code) !== "deny") {
        result.set(permission.code, permission.effect);
      }
    }

    parentId = parent.parentRoleId;
  }

  return result;
}

/*
 * Roles that inherit from `roleId` (directly
 * or further down). Picking one of them as
 * the parent would make a loop.
 */
export function descendantIds(roleId: string, roles: readonly Role[]): Set<string> {
  const children = new Map<string, string[]>();

  for (const role of roles) {
    if (role.parentRoleId) {
      children.set(role.parentRoleId, [...(children.get(role.parentRoleId) ?? []), role.id]);
    }
  }

  const result = new Set<string>();
  const queue = [...(children.get(roleId) ?? [])];

  while (queue.length > 0) {
    const id = queue.shift() as string;

    if (result.has(id) || id === roleId) {
      continue;
    }

    result.add(id);
    queue.push(...(children.get(id) ?? []));
  }

  return result;
}

/*
 * System roles (OWNER, CASHIER…) are
 * read-only — the Backend refuses any change
 * (403 SYSTEM_ROLE_READONLY). "Create a
 * similar role" (POST /roles/:id/clone)
 * copies them instead.
 */
export function isRoleEditable(role: Pick<Role, "isSystemRole">, canUpdate: boolean): boolean {
  return canUpdate && !role.isSystemRole;
}

/*
 * ==========================================
 * THE 21 SYSTEM ROLES (contract "after test" §F)
 * ==========================================
 *
 * Fixed by the Backend seed. The UI names
 * them from their code in the reader's
 * language (restaurant/roles: systemRoles.*)
 * and suggests the usual scope when one is
 * assigned.
 */
export type SuggestedScope = "tenant" | "branch";

export const SYSTEM_ROLES: Readonly<Record<string, { scope: SuggestedScope; mfa: boolean }>> = {
  OWNER: { scope: "tenant", mfa: true },
  SYSTEM_ADMIN: { scope: "tenant", mfa: true },
  GENERAL_MANAGER: { scope: "tenant", mfa: true },
  BRANCH_MANAGER: { scope: "branch", mfa: false },
  SHIFT_SUPERVISOR: { scope: "branch", mfa: false },
  HR_MANAGER: { scope: "tenant", mfa: true },
  HR_OFFICER: { scope: "branch", mfa: false },
  PAYROLL_OFFICER: { scope: "tenant", mfa: true },
  // X2 §1: FINANCE_MANAGER was merged into CFO (one finance-manager role only).
  // Accounting v4.0 §2: the CFO and the head-office accountant work on the whole
  // restaurant; a branch accountant on exactly one branch.
  CFO: { scope: "tenant", mfa: true },
  HQ_ACCOUNTANT: { scope: "tenant", mfa: true },
  ACCOUNTANT: { scope: "branch", mfa: false },
  AUDITOR: { scope: "tenant", mfa: false },
  INVENTORY_MANAGER: { scope: "tenant", mfa: false },
  PURCHASING_OFFICER: { scope: "tenant", mfa: false },
  STOREKEEPER: { scope: "branch", mfa: false },
  KITCHEN_MANAGER: { scope: "branch", mfa: false },
  CHEF: { scope: "branch", mfa: false },
  KITCHEN: { scope: "branch", mfa: false },
  CASHIER: { scope: "branch", mfa: false },
  WAITER: { scope: "branch", mfa: false },
  DRIVER: { scope: "branch", mfa: false },
  EMPLOYEE: { scope: "branch", mfa: false },
};

/*
 * X2 §1: there is exactly one CFO role. It
 * can't be copied ("create similar"), and a
 * new / renamed role can't take its name or
 * code (409 CFO_ROLE_IS_UNIQUE, shown on the
 * name field).
 */
export const CFO_ROLE = "CFO";

export function canCopyRole(role: { code: string }): boolean {
  return role.code !== CFO_ROLE;
}

interface RoleNaming {
  code: string;
  name: string;
  isSystemRole?: boolean;
  description?: string | null;
}

function isKnownSystemRole(role: Pick<RoleNaming, "code" | "isSystemRole">): boolean {
  return role.isSystemRole !== false && Object.hasOwn(SYSTEM_ROLES, role.code);
}

/*
 * What people read: the translated name of a
 * system role, the owner's own name for the
 * rest. Every screen names roles through
 * this (never role.name directly).
 */
export function roleLabel(role: RoleNaming): string {
  return isKnownSystemRole(role)
    ? i18n.t(`systemRoles.${role.code}.name`, { ns: "restaurant/roles", defaultValue: role.name })
    : role.name;
}

export function roleDescription(role: RoleNaming): string {
  return isKnownSystemRole(role)
    ? i18n.t(`systemRoles.${role.code}.description`, {
        ns: "restaurant/roles",
        defaultValue: role.description ?? "",
      })
    : (role.description ?? "");
}

/*
 * The scope people usually give this role
 * (null for the owner's own roles).
 */
export function suggestedScope(role: Pick<RoleNaming, "code" | "isSystemRole">): SuggestedScope | null {
  return isKnownSystemRole(role) ? SYSTEM_ROLES[role.code].scope : null;
}

/*
 * "Create similar": the copy's suggested name
 * ("Copy of Branch manager").
 */
export function cloneRoleName(sourceLabel: string): string {
  return i18n.t("clone.defaultName", { ns: "restaurant/roles", name: sourceLabel });
}

/*
 * ==========================================
 * EDIT ROLE DETAILS (PATCH /security/roles/:id)
 * ==========================================
 *
 * Only what changed is sent (an empty body is
 * 400 NOTHING_TO_UPDATE).
 */
export const roleDetailsSchema = z.object({
  name: z.string().trim().min(1, "create.errors.nameRequired").max(100, "create.errors.tooLong"),
  description: z.string().trim().max(500, "create.errors.tooLong"),
  requiresMfa: z.boolean(),
});

export type RoleDetailsValues = z.infer<typeof roleDetailsSchema>;

export interface UpdateRoleRequestDto {
  name?: string;
  description?: string;
  requires_mfa?: boolean;
}

export function roleDetailsPatch(
  role: Pick<Role, "name" | "description" | "requiresMfa">,
  values: RoleDetailsValues,
): UpdateRoleRequestDto {
  const patch: UpdateRoleRequestDto = {};
  const name = values.name.trim();
  const description = values.description.trim();

  if (name !== role.name) patch.name = name;
  if (description !== (role.description ?? "")) patch.description = description;
  if (values.requiresMfa !== role.requiresMfa) patch.requires_mfa = values.requiresMfa;

  return patch;
}
