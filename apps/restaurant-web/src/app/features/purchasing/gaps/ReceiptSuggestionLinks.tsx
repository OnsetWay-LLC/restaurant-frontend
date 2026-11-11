import {
  Undo2,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Skeleton,
} from "@onsetway/ui";

import {
  fmtQty,
} from "../docs/doc-common";

import {
  PUR_GAPS,
  SUGGESTION_TONE,
  receiptHasSuggestion,
  useReturnSuggestions,
} from "../pur-gaps";

/*
 * ==========================================
 * RECEIPT → ITS RETURN SUGGESTION (PUR Gaps §4)
 * ==========================================
 *
 * Posting a receipt with rejected quantities
 * opens one suggestion; the receipt links to
 * it (GET /return-suggestions?receipt_id=).
 */
export function ReceiptSuggestionLinks({
  receiptId,
  status,
  lines,
}: {
  receiptId: string;
  status: string;
  lines: readonly { qty_rejected?: string | number | null }[];
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/purchasing",
    );

  const locale =
    i18n.resolvedLanguage ?? "en";

  const canView =
    useCan(PUR_GAPS.suggestionView);

  const wanted =
    canView && receiptHasSuggestion(status, lines);

  const query =
    useReturnSuggestions({ receipt_id: receiptId, page: 1, limit: 5 }, wanted);

  if (!wanted) return null;

  const rows =
    query.data?.items ?? [];

  if (query.isPending) return <Skeleton className="h-14 w-full" />;
  if (rows.length === 0) return null;

  return (
    <div className="space-y-2 rounded-card border border-border bg-surface p-3">
      <p className="flex items-center gap-2 type-body-sm font-semibold text-fg">
        <Undo2
          aria-hidden="true"
          className="size-4"
        />
        {t("gaps.suggestions.title")}
      </p>
      <ul className="space-y-2">
        {rows.map((row) => (
          <li
            key={row.id}
            className="flex flex-wrap items-center gap-x-3 gap-y-1 type-body-sm"
          >
            <Link
              to={`/purchasing/return-suggestions/${row.id}`}
              className="font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:underline"
            >
              {t("gaps.suggestions.open")}
            </Link>
            <span className="text-fg-secondary">
              {t("gaps.suggestions.qty")}: <bdi dir="ltr" className="tabular-nums">{fmtQty(row.total_qty)}</bdi>
            </span>
            <span className="text-fg-secondary">{formatDate(row.created_at, locale)}</span>
            <Badge variant={SUGGESTION_TONE[row.status] ?? "neutral"}>{t(`gaps.suggestions.status.${row.status}`)}</Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
