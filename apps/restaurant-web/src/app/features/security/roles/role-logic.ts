import {
  z,
} from "zod";

import type {
  PermissionMatrixState,
} from "@onsetway/ui";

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

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length: number): string {
  const bytes = crypto.getRandomValues(new Uint8Array(length));

  return Array.from(bytes, (byte) => CODE_ALPHABET[byte % CODE_ALPHABET.length]).join("");
}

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
 * System roles (OWNER, CASHIER…) are shown
 * read-only: changing them affects every
 * restaurant default and OWNER could lock
 * everyone out. "Create a similar role"
 * copies them instead. (Pending Backend
 * confirmation.)
 */
export function isRoleEditable(role: Pick<Role, "isSystemRole">, canUpdate: boolean): boolean {
  return canUpdate && !role.isSystemRole;
}
