import {
  Navigate,
  useLocation,
} from "react-router-dom";

import {
  securityRedirect,
} from "./account-tabs";

/*
 * /account/security (reminder banner,
 * bookmarks) → /account?tab=security, the
 * #change-password anchor kept.
 */
export function LegacySecurityRedirect() {
  const {
    hash,
  } =
    useLocation();

  return (
    <Navigate
      to={securityRedirect(hash)}
      replace
    />
  );
}
