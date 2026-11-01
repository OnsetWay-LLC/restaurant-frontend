import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  buttonVariants,
} from "@onsetway/ui";

/*
 * Accounting codes a page can't load
 * without, and the screen that fixes each.
 */
const FIX: Record<string, { to: string; labelKey: string }> = {
  FISCAL_YEAR_NOT_CONFIGURED: { to: "/accounting/settings", labelKey: "settings.title" },
  ACC_BOOK_NOT_INITIALIZED: { to: "/accounting/books", labelKey: "books.goToBooks" },
  ACC_MOTHER_BOOK_REQUIRED: { to: "/accounting/books", labelKey: "books.goToBooks" },
  ACC_HEAD_OFFICE_MISSING: { to: "/organization/branches", labelKey: "loadError.branches" },
  ACCOUNT_MAPPING_MISSING: { to: "/accounting/mappings", labelKey: "accounts.unmapped.action" },
  ACC_BOOK_MAPPING_INCOMPLETE: { to: "/accounting/mappings", labelKey: "accounts.unmapped.action" },
};

/*
 * ==========================================
 * AN ACCOUNTING SCREEN THAT COULDN'T LOAD
 * ==========================================
 *
 * QueryErrorState (the reason, not "something
 * went wrong") + the way out when the cause
 * is a missing setup step.
 */
export function AccountingLoadError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const fix =
    FIX[toApiError(error).code ?? ""];

  return (
    <QueryErrorState
      error={error}
      onRetry={onRetry}
      action={
        fix ? (
          <Link
            to={fix.to}
            className={buttonVariants({ size: "sm", variant: "outline" })}
          >
            {t(fix.labelKey)}
          </Link>
        ) : undefined
      }
    />
  );
}
