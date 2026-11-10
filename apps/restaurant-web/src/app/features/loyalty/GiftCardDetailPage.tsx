import {
  useState,
} from "react";

import {
  ArrowDownLeft,
  ArrowUpRight,
  History,
  Info,
} from "lucide-react";

import {
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  InfoBanner,
  RowActionsMenu,
  Skeleton,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  EmptyLine,
  TablePager,
  TableScroll,
} from "../crm/crm-ui";

import {
  useBranchName,
} from "../crm/crm-common";

import {
  Section,
} from "../menu/menu-ui";

import {
  Fact,
} from "../pos/pos-ui";

import {
  CashRefundSheet,
  SaleSheet,
} from "./GiftCardSheets";

import {
  LOY,
  useCardAction,
  useCardTx,
  useGiftCard,
  type CardIssueResult,
  type GiftCard,
} from "./loyalty-common";

import {
  useLoyErrorToast,
} from "./loyalty-errors";

import {
  cardActions,
  cardTxDirection,
} from "./loyalty-logic";

import {
  CardNumber,
  CardStatusBadge,
  ExtendSheet,
  OneTimeSecretSheet,
  ReasonSheet,
} from "./loyalty-ui";

type Sheet = "activate" | "reload" | "block" | "unblock" | "void" | "replace" | "cash-refund" | "extend" | null;

const TX_LIMIT = 25;

function Transactions({
  card,
}: {
  card: GiftCard;
}) {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const branchName = useBranchName();
  const [page, setPage] = useState(1);
  const query = useCardTx(card.id, { page, limit: TX_LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <Section title={t("cards.transactions")}>
      {!query.data ? (
        query.isError ? <QueryErrorState error={query.error} onRetry={() => void query.refetch()} /> : <Skeleton className="h-24 w-full" />
      ) : rows.length === 0 ? (
        <EmptyLine>{t("cards.noTransactions")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("common.when")}</TableHead>
                <TableHead>{t("cards.txType")}</TableHead>
                <TableHead className="text-end">{t("cards.amount")}</TableHead>
                <TableHead className="text-end">{t("cards.balanceAfter")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("common.details")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const type = row.tx_type ?? row.type ?? "";
                const out = cardTxDirection(type, row.amount) === "out";

                return (
                  <TableRow key={row.id}>
                    <TableCell><bdi>{formatDateTime(row.created_at, language)}</bdi></TableCell>
                    <TableCell>
                      <span className="inline-flex items-center gap-1.5">
                        {out ? <ArrowUpRight aria-hidden="true" className="size-4 text-danger" /> : <ArrowDownLeft aria-hidden="true" className="size-4 text-success" />}
                        {t(`cards.txTypes.${type}`, { defaultValue: t("cards.txTypes.other") })}
                      </span>
                    </TableCell>
                    <TableCell className={`text-end tabular-nums ${out ? "text-danger" : "text-success"}`}>
                      <bdi dir="ltr">{`${out ? "−" : "+"}${format(String(row.amount).replace(/^-/, ""))}`}</bdi>
                    </TableCell>
                    <TableCell className="text-end tabular-nums">{row.balance_after ? format(row.balance_after) : "—"}</TableCell>
                    <TableCell><bdi>{branchName(row.branch_id, row.branch_name)}</bdi></TableCell>
                    <TableCell className="max-w-xs whitespace-normal">
                      <span className="block type-body-sm text-fg">{[row.method ? t(`sale.methods.${row.method}`, { defaultValue: row.method }) : null, row.reason].filter(Boolean).join(" · ") || "—"}</span>
                      {row.created_by_name && <span className="block type-caption text-fg-secondary">{row.created_by_name}</span>}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <TablePager page={page} total={query.data?.total ?? 0} limit={TX_LIMIT} onPage={setPage} />
    </Section>
  );
}

/*
 * ==========================================
 * GIFT CARD — /loyalty/gift-cards/:id (§5.2)
 * ==========================================
 *
 * The card (masked), its money, and what can be
 * done to it. Sale / activation / replacement
 * show the full number and PIN once.
 */
export function GiftCardDetailPage() {
  const { t } = useTranslation("restaurant/loyalty");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useLoyErrorToast();
  const { id = "" } = useParams();
  const query = useGiftCard(id);
  const card = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const action = useCardAction();
  const [sheet, setSheet] = useState<Sheet>(null);
  const [secret, setSecret] = useState<CardIssueResult | null>(null);
  const can = {
    issue: useCan(LOY.cardIssue),
    reload: useCan(LOY.cardReload),
    block: useCan(LOY.cardBlock),
    refund: useCan(LOY.cardCashRefund),
  };
  const allowed = card ? cardActions(card) : null;

  const menu = card && allowed
    ? [
        ...(can.block && allowed.block ? [{ id: "block", label: t("ops.block"), destructive: true, onSelect: () => setSheet("block") }] : []),
        ...(can.block && allowed.unblock ? [{ id: "unblock", label: t("ops.unblock"), onSelect: () => setSheet("unblock") }] : []),
        ...(can.block && allowed.extend ? [{ id: "extend", label: t("ops.extend"), onSelect: () => setSheet("extend") }] : []),
        ...(can.block && allowed.replace ? [{ id: "replace", label: t("ops.replace"), onSelect: () => setSheet("replace") }] : []),
        ...(can.refund && allowed.cashRefund ? [{ id: "refund", label: t("ops.cashRefund"), destructive: true, separatorBefore: true, onSelect: () => setSheet("cash-refund") }] : []),
        ...(can.block && allowed.void ? [{ id: "void", label: t("ops.void"), destructive: true, separatorBefore: true, onSelect: () => setSheet("void") }] : []),
      ]
    : [];

  const simple = (kind: "block" | "unblock" | "void" | "replace") => async (reason: string) => {
    try {
      const result = await action.mutateAsync({ id, action: kind, body: { reason } });

      toast.success(t(`ops.done.${kind}`));
      setSheet(null);
      if (kind === "replace" && result?.card) setSecret(result);
    } catch (error) {
      showError(error);
    }
  };

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !card ? "loading" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/loyalty/gift-cards", label: t("cards.back") }}
        header={{
          title: card ? <CardNumber card={card} /> : "",
          subtitle: card ? <span className="type-caption text-fg-secondary">{card.type_name ?? t("cards.card")}</span> : undefined,
          status: card ? <CardStatusBadge status={card.status} /> : undefined,
          actions: card ? (
            <div className="flex flex-wrap items-center gap-2">
              {can.issue && allowed?.activate && <Button onClick={() => setSheet("activate")}>{t("ops.activate")}</Button>}
              {can.reload && allowed?.reload && <Button variant="outline" onClick={() => setSheet("reload")}>{t("ops.reload")}</Button>}
              {menu.length > 0 && <RowActionsMenu items={menu} label={t("common.more")} dir={i18n.dir()} />}
            </div>
          ) : undefined,
        }}
        notices={
          card ? (
            <div className="space-y-3">
              {card.status === "blocked" && <InfoBanner tone="danger" title={t("cards.blockedNotice")} description={card.blocked_reason ?? undefined} />}
              {card.status === "issued" && <InfoBanner tone="info" title={t("cards.issuedNotice")} />}
              {card.status === "expired" && <InfoBanner tone="warning" title={t("cards.expiredNotice")} />}
            </div>
          ) : undefined
        }
        tabsLabel={t("cards.tabs")}
        tabs={[
          {
            value: "overview",
            label: t("cards.overview"),
            icon: <Info />,
            content: card ? (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatTile icon={<ArrowDownLeft aria-hidden="true" className="size-5" />} label={t("cards.balance")} value={format(card.balance)} tone={Number(card.balance) > 0 ? "success" : "neutral"} />
                  {card.initial_amount && <StatTile icon={<ArrowUpRight aria-hidden="true" className="size-5" />} label={t("cards.initial")} value={format(card.initial_amount)} />}
                </div>
                <Section title={t("cards.details")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("cards.expires")} value={card.expires_at ? formatDate(card.expires_at, language) : "—"} />
                    <Fact label={t("cards.activated")} value={card.activated_at ? formatDateTime(card.activated_at, language) : "—"} />
                    <Fact label={t("cards.pin")} value={t(card.has_pin ? "common.yes" : "common.no")} />
                    <Fact label={t("cards.reloadableFact")} value={card.reloadable === null || card.reloadable === undefined ? "—" : t(card.reloadable ? "common.yes" : "common.no")} />
                    <Fact label={t("sale.buyer")} value={card.buyer_name ?? "—"} />
                    <Fact label={t("sale.recipient")} value={card.recipient_name ?? "—"} />
                  </dl>
                </Section>
              </div>
            ) : null,
          },
          { value: "history", label: t("cards.transactions"), icon: <History />, content: card ? <Transactions card={card} /> : null },
        ]}
      />

      {card && (sheet === "activate" || sheet === "reload") && (
        <SaleSheet
          kind={sheet}
          card={card}
          onClose={() => setSheet(null)}
          onDone={(result) => {
            setSheet(null);
            if (sheet === "activate") setSecret(result);
          }}
        />
      )}
      {card && sheet === "block" && <ReasonSheet title={t("ops.blockTitle")} description={t("ops.blockHint")} label={t("common.reason")} submitLabel={t("ops.block")} destructive onClose={() => setSheet(null)} onSubmit={simple("block")} />}
      {card && sheet === "unblock" && <ReasonSheet title={t("ops.unblockTitle")} label={t("common.reason")} submitLabel={t("ops.unblock")} onClose={() => setSheet(null)} onSubmit={simple("unblock")} />}
      {card && sheet === "void" && <ReasonSheet title={t("ops.voidTitle")} description={t("ops.voidHint")} label={t("common.reason")} submitLabel={t("ops.void")} destructive onClose={() => setSheet(null)} onSubmit={simple("void")} />}
      {card && sheet === "replace" && <ReasonSheet title={t("ops.replaceTitle")} description={t("ops.replaceHint", { amount: format(card.balance) })} label={t("common.reason")} submitLabel={t("ops.replace")} onClose={() => setSheet(null)} onSubmit={simple("replace")} />}
      {card && sheet === "cash-refund" && <CashRefundSheet card={card} onClose={() => setSheet(null)} />}
      {card && sheet === "extend" && (
        <ExtendSheet
          title={t("ops.extendTitle")}
          current={card.expires_at}
          onClose={() => setSheet(null)}
          onSubmit={async (body) => {
            try {
              await action.mutateAsync({ id, action: "extend", body });
              toast.success(t("ops.done.extend"));
              setSheet(null);
            } catch (error) {
              showError(error);
            }
          }}
        />
      )}
      {secret && <OneTimeSecretSheet card={secret.card} pin={secret.pin} duplicate={secret.duplicate} onClose={() => setSecret(null)} />}
    </>
  );
}
