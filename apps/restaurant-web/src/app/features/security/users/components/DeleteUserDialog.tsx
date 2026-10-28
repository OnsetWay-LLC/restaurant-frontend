import {
  DeleteEntityDialog,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useDeleteUser,
} from "../users.queries";

/*
 * ==========================================
 * DELETE USER (after-test contract §A)
 * ==========================================
 *
 * DELETE /security/users/:id:
 * - never signed in → removed for good
 * - otherwise → "terminated": roles end,
 *   every session ends, the account stays in
 *   the records (filter "Terminated")
 *
 * Can't delete yourself; the last active
 * owner is protected (the dialog says why).
 *
 * Mount it when opened.
 */
export function DeleteUserDialog({
  user,
  onOpenChange,
  onDone,
}: {
  user: { id: string; fullName: string };
  onOpenChange: (open: boolean) => void;
  onDone?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/users",
    );

  const remove =
    useDeleteUser(
      user.id,
    );

  return (
    <DeleteEntityDialog
      open
      onOpenChange={onOpenChange}
      name={user.fullName}
      description={t("remove.description")}
      hideOutcomes
      request={() =>
        remove.mutateAsync()
      }
      successMessage={(outcome) =>
        t(`remove.success.${outcome}`, {
          name: user.fullName,
        })
      }
      onDone={() =>
        onDone?.()
      }
    />
  );
}
