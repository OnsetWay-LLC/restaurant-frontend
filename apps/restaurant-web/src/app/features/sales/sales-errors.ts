import {
  createElement,
} from "react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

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

import {
  POS,
} from "../pos/pos-common";

import {
  stockShortage,
} from "./sales-logic";

const LINK_CLASS = "text-brand-primary underline-offset-4 hover:underline";

/*
 * Codes this screen words itself (the shared
 * text doesn't fit a credit invoice).
 */
const FREE_QTY_ERRORS: Record<string, string> = {
  SAL_FREE_QTY_NEEDS_ITEM: "errors.freeQtyNeedsItem",
  SAL_LINE_FREE_QTY_INVALID: "errors.freeQtyInvalid",
};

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
 *
 * Posting now issues stock (Nov 2026): a
 * shortage names the item (and the line when
 * the caller passes the invoice lines); no
 * sales warehouse points to POS settings.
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
  const canPosSettings = useCan(POS.settingsManage);

  return (error: unknown, context: { lines?: readonly { id: string; item_name?: string | null; description?: string | null }[] } = {}) => {
    const api = toApiError(error);
    const code = salErrorCode(error);

    if (api.code === "INSUFFICIENT_STOCK") {
      const short = stockShortage(api.data, context.lines);
      const title = !short.item ? tSal("errors.insufficientStockUnknown") : short.line ? tSal("errors.insufficientStockLine", { item: short.item, line: short.line }) : tSal("errors.insufficientStock", { item: short.item });

      toast.error(title, { description: tSal("errors.insufficientStockHint"), duration: 8_000 });
    } else if (api.code === "POS_NO_SALES_WAREHOUSE") {
      toast.error(tSal("errors.noSalesWarehouse"), {
        description: canPosSettings ? createElement(Link, { to: "/pos/settings", className: LINK_CLASS }, tSal("errors.openPosSettings")) : tSal("errors.noSalesWarehouseAsk"),
        duration: 8_000,
      });
    } else if (api.code && FREE_QTY_ERRORS[api.code]) {
      toast.error(tSal(FREE_QTY_ERRORS[api.code] ?? ""));
    } else if (api.code === "CREDIT_LIMIT_EXCEEDED") {
      const data = api.data as Record<string, unknown>;
      const value = (key: string) => (data?.[key] != null ? format(data[key] as string) : "—");

      toast.error(t("server.CREDIT_LIMIT_EXCEEDED"), {
        description: tSal("errors.creditDetails", { limit: value("credit_limit"), exposure: value("exposure"), requested: value("requested"), available: value("available") }),
      });
    } else if (api.code === "TAX_IDENTITY_REQUIRED") {
      // O1 §4: a franchise branch without a valid tax identity on the document's date.
      toast.error(t("server.TAX_IDENTITY_REQUIRED"), {
        description: createElement(Link, { to: "/organization/tax-identities", className: LINK_CLASS }, tSal("errors.openTaxIdentities")),
        duration: 8_000,
      });
    } else if (code) {
      toast.error(t(`server.${code}`));
    } else {
      fallback(error);
    }
  };
}
