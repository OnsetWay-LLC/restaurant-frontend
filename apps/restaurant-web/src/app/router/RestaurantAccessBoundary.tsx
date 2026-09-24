import type {
  ReactNode,
} from "react";

import {
  RequireAuth,
  signOut,
} from "@onsetway/auth";

import {
  AccessProfileGate,
  AccessScopeProvider,
  RequireAppAccess,
  TENANT_SCOPE,
} from "@onsetway/access-control";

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
 *       AccessScopeProvider (tenant for now)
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
          <AccessScopeProvider
            scope={
              TENANT_SCOPE
            }
          >
            {children}
          </AccessScopeProvider>
        </RequireAppAccess>
      </AccessProfileGate>
    </RequireAuth>
  );
}
