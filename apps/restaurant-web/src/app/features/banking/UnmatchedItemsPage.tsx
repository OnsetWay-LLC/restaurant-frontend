import {
  useState,
} from "react";

import {
  Check,
  FileWarning,
  Link2,
  Pencil,
  Send,
  Tag,
} from "lucide-react";

import {
  formatDay,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  IconButton,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

import {
  useMoney,
} from "../../lib/money";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  BNK,
  useApproveItem,
  useBankAccountNames,
  usePostItem,
  useUnmatchedItems,
} from "./banking-api";

import {
  useBankingErrorToast,
} from "./banking-errors";

import {
  ITEM_TYPES,
  RESOLUTIONS,
  STAGE_TONE,
  ageTone,
  itemActions,
  itemStage,
  pageCount,
} from "./banking.logic";

import type {
  UnmatchedItem,
} from "./banking-types";

import {
  BankAccountSelect,
  EntryLink,
  FilterBox,
  ToneBadge,
} from "./banking-ui";

import {
  ItemSheet,
} from "./ItemSheet";

import {
  MatchSheet,
} from "./MatchSheet";

const LIMIT = 50;

/*
 * ==========================================
 * UNMATCHED ITEMS — /banking/unmatched (W1 §6)
 * ==========================================
 *
 * The work list of statement lines nothing
 * matched: classify each one; fees and interest
 * are then sent to post (no tax) and approved
 * by someone allowed.
 */
export function UnmatchedItemsPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = useBankingErrorToast();
  const banks = useBankAccountNames();
  const canUpdate = useCan(BNK.itemUpdate);
  const canApprove = useCan(BNK.itemApprove);
  const canMatch = useCan(BNK.reconCreate);
  const post = usePostItem();
  const approve = useApproveItem();
  const [account, setAccount] = useState("");
  const [type, setType] = useState("all");
  const [resolution, setResolution] = useState("all");
  const [page, setPage] = useState(1);
  const [classifying, setClassifying] = useState<UnmatchedItem | null>(null);
  const [matching, setMatching] = useState<UnmatchedItem | null>(null);
  const [posting, setPosting] = useState<{ row: UnmatchedItem; key: string } | null>(null);
  const [approving, setApproving] = useState<UnmatchedItem | null>(null);
  const query = useUnmatchedItems({ bank_account_id: account || undefined, item_type: type === "all" ? undefined : type, resolution_status: resolution === "all" ? undefined : resolution, page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("items.title")}
        description={t("items.description")}
        total={query.data?.total}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <FilterBox wide><BankAccountSelect value={account} onChange={(id) => { setAccount(id); setPage(1); }} withAll /></FilterBox>
            <FilterBox>
              <Select aria-label={t("items.type")} dir={i18n.dir()} value={type} onValueChange={(value) => { setType(value); setPage(1); }} options={[{ value: "all", label: t("items.allTypes") }, ...ITEM_TYPES.map((value) => ({ value, label: t(`items.types.${value}`) }))]} />
            </FilterBox>
            <FilterBox>
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={resolution} onValueChange={(value) => { setResolution(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...RESOLUTIONS.map((value) => ({ value, label: t(`items.resolutions.${value}`) }))]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(account) || type !== "all" || resolution !== "all"}
        onClearFilters={() => { setAccount(""); setType("all"); setResolution("all"); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileWarning aria-hidden="true" className="size-6" />, title: t("items.empty"), description: t("items.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("items.line")}</TableHead>
                <TableHead>{t("common.amount")}</TableHead>
                <TableHead>{t("items.age")}</TableHead>
                <TableHead>{t("items.type")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const stage = itemStage(row);
                const actions = itemActions(row, { update: canUpdate, approve: canApprove });

                return (
                  <TableRow key={row.statement_line_id}>
                    <TableCell>
                      <span className="type-body-sm text-fg">{formatDay(row.line_date ?? row.transaction_date ?? null, language)}</span>
                      <p className="type-caption text-fg-secondary"><bdi>{row.description || "—"}</bdi>{row.reference ? <> · <bdi dir="ltr">{row.reference}</bdi></> : null}</p>
                      {!account && row.bank_account_id && <p className="type-caption text-fg-muted"><bdi>{banks.nameOf(row.bank_account_id)}</bdi></p>}
                    </TableCell>
                    <TableCell className={`tabular-nums ${row.amount.startsWith("-") ? "text-danger" : "text-success"}`}>{format(row.amount, { signed: true })}</TableCell>
                    <TableCell>
                      {typeof row.age_days === "number" ? <ToneBadge tone={ageTone(row.age_days)}>{t("items.ageDays", { count: row.age_days })}</ToneBadge> : "—"}
                    </TableCell>
                    <TableCell>
                      {row.item_type ? t(`items.types.${row.item_type}`) : <span className="text-fg-muted">{t("items.unclassified")}</span>}
                      {row.notes && <p className="type-caption text-fg-secondary"><bdi>{row.notes}</bdi></p>}
                    </TableCell>
                    <TableCell>
                      <ToneBadge tone={STAGE_TONE[stage]}>{t(`items.stages.${stage}`)}</ToneBadge>
                      {row.journal_entry_id && <div className="mt-1"><EntryLink id={row.journal_entry_id} /></div>}
                    </TableCell>
                    <TableCell>
                      <div className="flex gap-1">
                        {stage === "unclassified" && canMatch && <IconButton variant="ghost" aria-label={t("matches.manual")} icon={<Link2 />} onClick={() => setMatching(row)} />}
                        {actions.includes("classify") && <IconButton variant="ghost" aria-label={t("items.classify")} icon={<Tag />} onClick={() => setClassifying(row)} />}
                        {actions.includes("edit") && <IconButton variant="ghost" aria-label={t("items.edit")} icon={<Pencil />} onClick={() => setClassifying(row)} />}
                        {actions.includes("post") && <IconButton variant="ghost" aria-label={t("items.post")} icon={<Send />} onClick={() => setPosting({ row, key: createIdempotencyKey() })} />}
                        {actions.includes("approve") && <IconButton variant="ghost" aria-label={t("items.approve")} icon={<Check />} onClick={() => setApproving(row)} />}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {classifying && (
        <ItemSheet
          lineId={classifying.statement_line_id}
          itemId={classifying.item_id ?? null}
          amount={classifying.amount}
          description={classifying.description}
          initial={{ item_type: classifying.item_type ?? "", counter_account_id: classifying.counter_account_id ?? "", notes: classifying.notes ?? "" }}
          onClose={() => setClassifying(null)}
        />
      )}
      {matching && <MatchSheet lineId={matching.statement_line_id} amount={matching.amount} description={matching.description} onClose={() => setMatching(null)} />}
      {posting && (
        <ConfirmDialog
          open
          onOpenChange={() => setPosting(null)}
          title={t("items.post")}
          description={t("items.postHint", { amount: format(posting.row.amount, { signed: true }) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("items.post")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await post.mutateAsync({ id: posting.row.item_id ?? "", key: posting.key });
            toast.success(t("items.posted"));
          }}
          onConfirmError={showError}
        />
      )}
      {approving && (
        <ConfirmDialog
          open
          onOpenChange={() => setApproving(null)}
          title={t("items.approve")}
          description={t("items.approveHint", { amount: format(approving.amount, { signed: true }) })}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("items.approve")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await approve.mutateAsync(approving.item_id ?? "");
            toast.success(t("items.approved"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
