import {
  useState,
} from "react";

import {
  CreditCard,
  Plus,
  ScanSearch,
} from "lucide-react";

import {
  Link,
  useNavigate,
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
  Button,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  useMoney,
} from "../../lib/money";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  BalanceSheet,
  SaleSheet,
} from "./GiftCardSheets";

import {
  LOY,
  useCardTypes,
  useGiftCards,
  type CardIssueResult,
} from "./loyalty-common";

import {
  CARD_STATUSES,
} from "./loyalty-logic";

import {
  CardNumber,
  CardStatusBadge,
  OneTimeSecretSheet,
} from "./loyalty-ui";

const LIMIT = 50;

/*
 * ==========================================
 * GIFT CARDS — /loyalty/gift-cards (§5.2)
 * ==========================================
 *
 * Every card, masked (last 4 only). Find one by
 * its last 4 digits, sell a new one, or check a
 * balance by the full number.
 */
export function GiftCardsPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const { format } = useMoney();
  const canIssue = useCan(LOY.cardIssue);
  const canRedeem = useCan(LOY.cardRedeem);
  const list = useListUrlState(["status", "type", "batch"]);
  const last4 = /^\d{4}$/.test(list.search.trim()) ? list.search.trim() : undefined;
  const types = useCardTypes();
  const query = useGiftCards({ status: list.filters.status, type_id: list.filters.type, batch_id: list.filters.batch, last4, page: list.page, limit: LIMIT });
  const [sheet, setSheet] = useState<"sell" | "balance" | null>(null);
  const [issued, setIssued] = useState<CardIssueResult | null>(null);
  const rows = query.data?.items ?? [];
  const typeName = (id: string | null | undefined, fallback?: string | null) => fallback ?? (types.data ?? []).find((row) => row.id === id)?.name ?? "—";

  return (
    <>
      <ListPageTemplate
        title={t("cards.title")}
        description={t("cards.description")}
        total={query.data?.total}
        primaryAction={
          canIssue || canRedeem ? (
            <div className="flex flex-wrap gap-2">
              {canRedeem && (
                <Button variant="outline" onClick={() => setSheet("balance")}>
                  <ScanSearch aria-hidden="true" className="size-4" />
                  {t("balance.title")}
                </Button>
              )}
              {canIssue && (
                <Button onClick={() => setSheet("sell")}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t("cards.sell")}
                </Button>
              )}
            </div>
          ) : undefined
        }
        filters={
          <div className="flex flex-wrap gap-2">
            <Input aria-label={t("cards.last4")} placeholder={t("cards.last4")} inputMode="numeric" dir="ltr" maxLength={4} className="w-32" value={list.search} onChange={(event) => list.setSearch(event.target.value.replace(/\D/g, ""))} />
            <Select
              aria-label={t("common.status")}
              dir={i18n.dir()}
              value={list.filters.status ?? "all"}
              onValueChange={(value) => list.setFilter("status", value === "all" ? null : value)}
              options={[{ value: "all", label: t("cards.allStatuses") }, ...CARD_STATUSES.map((value) => ({ value, label: t(`cards.statuses.${value}`) }))]}
            />
            <Select
              aria-label={t("sale.type")}
              dir={i18n.dir()}
              value={list.filters.type ?? "all"}
              onValueChange={(value) => list.setFilter("type", value === "all" ? null : value)}
              options={[{ value: "all", label: t("cards.allTypes") }, ...(types.data ?? []).map((row) => ({ value: row.id, label: row.name }))]}
            />
            {list.filters.batch && (
              <Button variant="ghost" size="sm" onClick={() => list.setFilter("batch", null)}>
                {t("cards.clearBatch")}
              </Button>
            )}
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search || list.filters.status || list.filters.type || list.filters.batch)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <CreditCard aria-hidden="true" className="size-6" />, title: t("cards.empty"), description: t("cards.emptyHint") }}
        pagination={{ page: list.page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: list.setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("cards.number")}</TableHead>
                <TableHead>{t("sale.type")}</TableHead>
                <TableHead className="text-end">{t("cards.balance")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead>{t("cards.expires")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/loyalty/gift-cards/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline">
                      <CardNumber card={row} />
                    </Link>
                  </TableCell>
                  <TableCell><bdi>{typeName(row.type_id, row.type_name)}</bdi></TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.balance)}</TableCell>
                  <TableCell><CardStatusBadge status={row.status} /></TableCell>
                  <TableCell>{row.expires_at ? formatDate(row.expires_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {sheet === "sell" && (
        <SaleSheet
          kind="sell"
          onClose={() => setSheet(null)}
          onDone={(result) => {
            setSheet(null);
            setIssued(result);
          }}
        />
      )}
      {sheet === "balance" && <BalanceSheet onClose={() => setSheet(null)} onOpenCard={(id) => navigate(`/loyalty/gift-cards/${id}`)} />}
      {issued && <OneTimeSecretSheet card={issued.card} pin={issued.pin} duplicate={issued.duplicate} onClose={() => setIssued(null)} />}
    </>
  );
}
