import {
  getApiClient,
} from "@onsetway/api-client";

/*
 * ==========================================
 * MY ACCOUNT — CHANGE PASSWORD
 * ==========================================
 *
 * App Access Contract v1.2 §4
 *
 * POST /security/users/:id/change-password
 * Any signed-in user, for their own account
 * only (the id must be their own user.id).
 *
 * Errors are thrown as-is (ApiError via
 * toApiError) so the form can map the codes:
 *   422 SEC_CURRENT_PASSWORD_INVALID  (NOT a
 *       sign-out — just a message)
 *   422 SEC_PASSWORD_REUSE_DENIED
 *   403 SEC_CHANGE_PASSWORD_SELF_ONLY
 *   400 weak password / missing field
 */
export interface ChangePasswordRequest {
  userId: string;

  currentPassword: string;

  newPassword: string;
}

interface ChangePasswordApiResponse {
  message: string;

  must_change_password: boolean;
}

export async function changePassword({
  userId,
  currentPassword,
  newPassword,
}: ChangePasswordRequest): Promise<{ mustChangePassword: boolean }> {
  const { data } = await getApiClient().post<ChangePasswordApiResponse>(
    `/security/users/${userId}/change-password`,
    {
      current_password: currentPassword,
      new_password: newPassword,
    },
  );

  return {
    mustChangePassword: data.must_change_password,
  };
}
