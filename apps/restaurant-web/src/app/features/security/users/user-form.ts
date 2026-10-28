import {
  z,
} from "zod";

import {
  isPasswordPolicyMet,
} from "@onsetway/auth";

import type {
  CreateUserFormValues,
  CreateUserRequestDto,
  EditUserFormValues,
  UpdateUserRequestDto,
  UserDetail,
} from "./users.types";

import {
  phoneSchema,
} from "../../../lib/phone";

/*
 * ==========================================
 * USER FORMS (App Access Contract v1.2)
 * ==========================================
 *
 * §2 create:
 * - username   3–100, English letters,
 *              numbers, . _ - (no spaces)
 * - full_name  required, up to 200
 * - email      valid, up to 255 — REQUIRED
 *              here (product decision:
 *              sign-in is by email)
 * - phone      optional, up to 30
 * - password   8+, upper + lower + number
 *              + symbol
 *
 * §3 edit: full_name and default branch
 * only.
 *
 * Messages are i18n keys (restaurant/users).
 */
const fullNameRule = z
  .string()
  .trim()
  .min(1, "form.errors.fullNameRequired")
  .max(200, "form.errors.tooLong");

export const USERNAME_MAX_LENGTH = 100;

export const createUserSchema = z.object({
  fullName: fullNameRule,
  username: z
    .string()
    .trim()
    .min(3, "form.errors.usernameShort")
    .max(USERNAME_MAX_LENGTH, "form.errors.tooLong")
    .regex(/^[a-zA-Z0-9._-]+$/, "form.errors.usernameFormat"),
  email: z
    .string()
    .trim()
    .min(1, "form.errors.emailRequired")
    .max(255, "form.errors.tooLong")
    .email("form.errors.emailInvalid"),
  phone: phoneSchema(30),
  defaultBranchId: z.string(),
  password: z
    .string()
    .min(1, "form.errors.passwordRequired")
    .refine(
      (value) => value.length === 0 || isPasswordPolicyMet(value),
      "form.errors.passwordPolicy",
    ),
});

export const editUserSchema = z.object({
  fullName: fullNameRule,
  defaultBranchId: z.string(),
});

export const CREATE_USER_DEFAULTS: CreateUserFormValues = {
  fullName: "",
  username: "",
  email: "",
  phone: "",
  defaultBranchId: "",
  password: "",
};

export function userToEditValues(
  user: Pick<UserDetail, "fullName" | "defaultBranchId">,
): EditUserFormValues {
  return {
    fullName: user.fullName,
    defaultBranchId: user.defaultBranchId ?? "",
  };
}

/*
 * Create body: trimmed, empty optional
 * fields left out.
 */
export function toCreateUserRequest(values: CreateUserFormValues): CreateUserRequestDto {
  const phone = values.phone.trim();

  return {
    username: values.username.trim(),
    full_name: values.fullName.trim(),
    email: values.email.trim(),
    ...(phone ? { phone } : {}),
    ...(values.defaultBranchId ? { default_branch_id: values.defaultBranchId } : {}),
    password: values.password,
  };
}

/*
 * Edit body: only what changed. "No default
 * branch" is sent as null (§3). Empty object
 * = nothing to save.
 */
export function buildUserPatch(
  user: Pick<UserDetail, "fullName" | "defaultBranchId">,
  values: EditUserFormValues,
): UpdateUserRequestDto {
  const patch: UpdateUserRequestDto = {};

  const fullName = values.fullName.trim();

  if (fullName !== user.fullName) {
    patch.full_name = fullName;
  }

  const branchId = values.defaultBranchId || null;

  if (branchId !== (user.defaultBranchId ?? null)) {
    patch.default_branch_id = branchId;
  }

  return patch;
}

/*
 * Suggest a username: first name + "_" +
 * last name, lower case.
 *   "Ahmad Mohammad Saleh" → "ahmad_saleh"
 *   "Rama Mohammad"        → "rama_mohammad"
 *   "Ahmad"                → "ahmad"
 * Accents are dropped (José → jose); words
 * that are not Latin are skipped, so an
 * Arabic name gives "" (the owner types one).
 */
export function suggestUsername(fullName: string): string {
  const words = fullName
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z0-9]/g, ""))
    .filter(Boolean);

  if (words.length === 0) {
    return "";
  }

  const parts = words.length === 1 ? words : [words[0], words[words.length - 1]];

  return parts.join("_").slice(0, USERNAME_MAX_LENGTH);
}
