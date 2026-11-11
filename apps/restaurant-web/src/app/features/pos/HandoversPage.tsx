import {
  useState,
} from "react";

import {
  HandCoins,
  Landmark,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  Badge,
  Combobox,
  FormField,
  IconButton,
  InfoBanner,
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
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  POS,
  useCashDeposits,
  useHandovers,
  useLinkDeposit,
  useStaff,
} from "./pos-common";

import {
  posErrorCode,
  usePosErrorToast,
} from "./pos-errors";

import {
  depositOptions,
  pageCount,
  toNumber,
  type DepositOption,
} from "./pos-logic";

import type {
  Handover,
} from "./pos-types";

import {
  BranchSelect,
} from "./pos-ui";

/*
 * Pick the bank deposit (W1 §3) the handed cash
 * went into, by its receipt number, day and
 * amount (never its id).
 */
function LinkDepositSheet({
  handover,
  onClose,
}: {
  handover: Handover;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const canSeeDeposits = useCan(POS.depositView);
  const link = useLinkDeposit();
  const deposits = useCashDeposits({}, canSeeDeposits);
  const options = depositOptions(deposits.data);
  const [depositId, setDepositId] = useState("");
  const [tried, setTried] = useState(false);
  const picked = options.find((row) => row.id === depositId);
  const label = (row: DepositOption) => t("handovers.depositOption", { receipt: row.receipt, amount: format(row.amount) });

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("handovers.linkTitle", { amount: format(handover.amount) })}
      description={t("handovers.linkPickHint")}
      submitLabel={t("handovers.link")}
      submitDisabled={!canSeeDeposits}
      isSubmitting={link.isPending}
      isDirty={Boolean(depositId)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!depositId) return;

        try {
          await link.mutateAsync({ id: handover.id, depositId });
          toast.success(t("handovers.linked"));
          onClose();
        } catch (error) {
          showError(error);

          // P1 §7: the deposit is gone or voided — pick again from a fresh list
          const code = posErrorCode(error);

          if (code === "SES_BANK_DEPOSIT_NOT_FOUND" || code === "SES_BANK_DEPOSIT_VOIDED") {
            setDepositId("");
            void deposits.refetch();
          }
        }
      }}
    >
      {!canSeeDeposits ? (
        <InfoBanner tone="warning" title={t("handovers.depositNoAccess")} description={t("handovers.depositNoAccessHint")} />
      ) : deposits.isError ? (
        <QueryErrorState error={deposits.error} onRetry={() => void deposits.refetch()} />
      ) : (
        <>
          <FormField id="deposit-pick" label={t("handovers.deposit")} description={t("handovers.depositHint")} required error={tried && !depositId ? t("errors.deposit") : undefined}>
            <Combobox
              id="deposit-pick"
              aria-label={t("handovers.deposit")}
              value={depositId}
              isInvalid={tried && !depositId}
              selectedLabel={picked ? label(picked) : undefined}
              placeholder={t("handovers.depositPlaceholder")}
              emptyLabel={t("handovers.noDeposits")}
              isLoading={deposits.isFetching}
              onValueChange={setDepositId}
              options={options.map((row) => ({
                value: row.id,
                label: label(row),
                keywords: [row.receipt, row.bank ?? ""],
                description: [row.date ? formatDate(row.date, language) : null, row.bank, t(`handovers.depositStatuses.${row.status}`, { defaultValue: t("handovers.depositStatuses.other") })].filter(Boolean).join(" · "),
              }))}
            />
          </FormField>
          {picked && toNumber(picked.amount) !== toNumber(handover.amount) && <InfoBanner tone="warning" title={t("handovers.depositDiffers")} description={t("handovers.depositDiffersHint", { deposit: format(picked.amount), handover: format(handover.amount) })} />}
        </>
      )}
    </FormSheet>
  );
}

/*
 * ==========================================
 * CASH HANDOVERS — /pos/handovers (POS §2.7)
 * ==========================================
 */
export function HandoversPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { format } = useMoney();
  const staff = useStaff();
  const canLink = useCan(POS.handoverCreate);
  const [branchId, setBranchId] = usePageBranch();
  const [status, setStatus] = useState("pending_deposit");
  const [page, setPage] = useState(1);
  const query = useHandovers({ branch_id: branchId || undefined, status: status === "all" ? undefined : status, page, limit: 50 });
  const [linking, setLinking] = useState<Handover | null>(null);
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("handovers.title")}
        description={t("handovers.description")}
        total={query.data?.total}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <BranchSelect value={branchId} onChange={(id) => { setBranchId(id); setPage(1); }} />
            <div className="w-full sm:max-w-[14rem]">
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, { value: "pending_deposit", label: t("handovers.statuses.pending_deposit") }, { value: "deposited", label: t("handovers.statuses.deposited") }]} />
            </div>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={status !== "all"}
        onClearFilters={() => setStatus("all")}
        isEmpty={rows.length === 0}
        empty={{ icon: <HandCoins aria-hidden="true" className="size-6" />, title: t("handovers.empty"), description: t("handovers.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, 50), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("handovers.when")}</TableHead>
                <TableHead>{t("handovers.from")}</TableHead>
                <TableHead>{t("handovers.receiver")}</TableHead>
                <TableHead>{t("handovers.counted")}</TableHead>
                <TableHead>{t("handovers.amount")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {canLink && <TableHead>{t("common.actions")}</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    {formatDateTime(row.handover_at, language)}
                    <p className="type-caption text-fg-secondary">{t(row.cash_session_id ? "handovers.fromDrawer" : "handovers.fromDay")}</p>
                  </TableCell>
                  <TableCell><bdi>{staff.nameOf(row.handed_by)}</bdi></TableCell>
                  <TableCell><bdi>{staff.nameOf(row.received_by)}</bdi></TableCell>
                  <TableCell className="tabular-nums">{format(row.counted_amount)}</TableCell>
                  <TableCell className="tabular-nums">
                    {format(row.amount)}
                    {row.difference_reason && <p className="type-caption text-fg-secondary"><bdi>{row.difference_reason}</bdi></p>}
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.status === "deposited" ? "success" : "warning"}>{t(`handovers.statuses.${row.status}`)}</Badge>
                    {row.deposited_at && <p className="type-caption text-fg-secondary">{formatDateTime(row.deposited_at, language)}</p>}
                  </TableCell>
                  {canLink && (
                    <TableCell>
                      {row.status === "pending_deposit" && <IconButton variant="ghost" aria-label={t("handovers.link")} icon={<Landmark />} onClick={() => setLinking(row)} />}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {linking && <LinkDepositSheet handover={linking} onClose={() => setLinking(null)} />}
    </>
  );
}
