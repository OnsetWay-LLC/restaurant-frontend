import {
  createElement,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

/*
 * ==========================================
 * SAL — SERVER ERRORS (§0)
 * ==========================================
 *
 * A code with its own message in errors →
 * server.<CODE> is shown as it is (SAL_*,
 * RPT_*). Over the credit limit (409) also
 * says the numbers the server sent back.
 * Anything else goes through the app's toast.
 */
export function salErrorCode(error: unknown): string | null {
  const code = toApiError(error).code;

  return code && i18n.exists(`errors:server.${code}`) ? code : null;
}

export function useSalErrorToast() {
  const { t } = useTranslation("errors");
  const { t: tSal } = useTranslation("restaurant/sales");
  const { format } = useMoney();
  const fallback = useErrorToast();

  return (error: unknown) => {
    const api = toApiError(error);
    const code = salErrorCode(error);

    if (api.code === "CREDIT_LIMIT_EXCEEDED") {
      const data = api.data as Record<string, unknown>;
      const value = (key: string) => (data?.[key] != null ? format(data[key] as string) : "—");

      toast.error(t("server.CREDIT_LIMIT_EXCEEDED"), {
        description: tSal("errors.creditDetails", { limit: value("credit_limit"), exposure: value("exposure"), requested: value("requested"), available: value("available") }),
      });
    } else if (api.code === "TAX_IDENTITY_REQUIRED") {
      // O1 §4: a franchise branch without a valid tax identity on the document's date.
      toast.error(t("server.TAX_IDENTITY_REQUIRED"), {
        description: createElement(Link, { to: "/organization/tax-identities", className: "text-brand-primary underline-offset-4 hover:underline" }, tSal("errors.openTaxIdentities")),
        duration: 8_000,
      });
    } else if (code) {
      toast.error(t(`server.${code}`));
    } else {
      fallback(error);
    }
  };
}
