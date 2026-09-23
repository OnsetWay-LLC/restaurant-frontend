import type {
  AccessProfile,
  ApplicationAccess,
  ApplicationCode,
} from "../types";

export function getApplicationAccess(
  profile: AccessProfile,
  applicationCode: ApplicationCode,
): ApplicationAccess | null {
  return (
    profile.applications.find(
      (application) => application.code === applicationCode,
    ) ?? null
  );
}

export function hasAppAccess(
  profile: AccessProfile,
  applicationCode: ApplicationCode,
): boolean {
  return getApplicationAccess(profile, applicationCode) !== null;
}
