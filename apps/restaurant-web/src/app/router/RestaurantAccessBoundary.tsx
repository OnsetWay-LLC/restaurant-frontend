import type {
  ReactNode,
} from "react";

import {
  RequireAuth,
  signOut,
} from "@onsetway/auth";

import {
  AccessProfileGate,
  RequireAppAccess,
} from "@onsetway/access-control";

import {
  BranchProvider,
} from "../branch/BranchProvider";

import {
  ERROR_PAGE_HOME_HREF,
  ERROR_PAGE_PRODUCT_LABEL,
} from "./error-page-config";

/*
 * ==========================================
 * RESTAURANT ACCESS BOUNDARY
 * ==========================================
 *
 * RequireAuth           → signed in?
 *   AccessProfileGate   → access profile loaded?
 *     RequireAppAccess  → "restaurant" in applications[]?
 *       BranchProvider      → selected branch + permission scope
 *         children
 *
 * Page-level checks use <RequirePermission>,
 * buttons use <Can> / useCan().
 */
export function RestaurantAccessBoundary({
  children,
}: {
  children:
    ReactNode;
}) {
  return (
    <RequireAuth>
      <AccessProfileGate
        homeHref={
          ERROR_PAGE_HOME_HREF
        }
        productLabel={
          ERROR_PAGE_PRODUCT_LABEL
        }
      >
        <RequireAppAccess
          app="restaurant"
          productLabel={
            ERROR_PAGE_PRODUCT_LABEL
          }
          onSignOut={() => {
            void signOut();
          }}
        >
          <BranchProvider>
            {children}
          </BranchProvider>
        </RequireAppAccess>
      </AccessProfileGate>
    </RequireAuth>
  );
}
