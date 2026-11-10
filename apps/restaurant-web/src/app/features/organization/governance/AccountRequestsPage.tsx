import {
  useMemo,
  useState,
} from "react";

import {
  Ban,
  Check,
  FilePlus2,
  Plus,
  X,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  AccountPicker,
} from "../../accounting/components/accounting-ui";

import {
  ORG,
  useAccountRequestAction,
  useAccountRequests,
  useCreateAccountRequest,
  useParentAccounts,
} from "./governance-api";

import {
  errorCodeOf,
  errorDataOf,
  useOrgErrorToast,
} from "./governance-errors";

import {
  ACCOUNT_REQUEST_TONE,
  accountRequestActions,
  accountRequestBody,
  accountRequestProblems,
  emptyAccountRequest,
  localName,
  pageCount,
  similarAccountsOf,
  toneOf,
  type AccountRequestValues,
} from "./governance.logic";

import {
  ACCOUNT_REQUEST_STATUSES,
  type AccountRequest,
} from "./governance-types";

import {
  BranchSelect,
  Day,
  FilterBox,
  ReasonSheet,
  ToneBadge,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
  useLanguage,
} from "./governance-hooks";

const LIMIT = 50;

function NewRequestSheet({ initialBranch, onClose }: { initialBranch: string; onClose: () => void }) {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const create = useCreateAccountRequest();
  const [values, setValues] = useState<AccountRequestValues>(() => emptyAccountRequest(initialBranch));
  const [tried, setTried] = useState(false);
  const parents = useParentAccounts(values.requesting_branch_id);
  const problems = accountRequestProblems(values);
  const set = (patch: Partial<AccountRequestValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("accountRequests.add")}
      description={t("accountRequests.addHint")}
      submitLabel={t("accountRequests.submit")}
      isSubmitting={create.isPending}
      isDirty={Boolean(values.proposed_name_ar || values.purpose)}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await create.mutateAsync(accountRequestBody(values));
          toast.success(t("accountRequests.created"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="ar-branch" label={t("common.branch")} required error={error("requesting_branch_id")}>
        <BranchSelect value={values.requesting_branch_id} onChange={(id) => set({ requesting_branch_id: id, proposed_parent_account_id: "" })} invalid={Boolean(error("requesting_branch_id"))} />
      </FormField>
      <FormField id="ar-parent" label={t("accountRequests.parent")} description={t("accountRequests.parentHint")} required error={error("proposed_parent_account_id")}>
        <AccountPicker id="ar-parent" accounts={parents.data ?? []} value={values.proposed_parent_account_id} onChange={(id) => set({ proposed_parent_account_id: id })} isInvalid={Boolean(error("proposed_parent_account_id"))} placeholder={t("accountRequests.chooseParent")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ar-name-ar" label={t("common.nameAr")} required error={error("proposed_name_ar")}>
          <Input id="ar-name-ar" dir="rtl" lang="ar" maxLength={200} value={values.proposed_name_ar} onChange={(event) => set({ proposed_name_ar: event.target.value })} />
        </FormField>
        <FormField id="ar-name-en" label={t("common.nameEn")} error={error("proposed_name_en")}>
          <Input id="ar-name-en" dir="ltr" lang="en" maxLength={200} value={values.proposed_name_en} onChange={(event) => set({ proposed_name_en: event.target.value })} />
        </FormField>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="ar-balance" label={t("accountRequests.normalBalance")}>
          <Select
            aria-label={t("accountRequests.normalBalance")}
            dir={i18n.dir()}
            value={values.proposed_normal_balance || "auto"}
            onValueChange={(value) => set({ proposed_normal_balance: value === "auto" ? "" : value })}
            options={[{ value: "auto", label: t("accountRequests.fromParent") }, { value: "debit", label: t("accountRequests.debit") }, { value: "credit", label: t("accountRequests.credit") }]}
          />
        </FormField>
        <FormField id="ar-statement" label={t("accountRequests.statement")}>
          <Select
            aria-label={t("accountRequests.statement")}
            dir={i18n.dir()}
            value={values.proposed_statement || "auto"}
            onValueChange={(value) => set({ proposed_statement: value === "auto" ? "" : value })}
            options={[{ value: "auto", label: t("accountRequests.fromParent") }, { value: "balance_sheet", label: t("accountRequests.balanceSheet") }, { value: "income_statement", label: t("accountRequests.incomeStatement") }]}
          />
        </FormField>
      </div>
      <FormField id="ar-purpose" label={t("accountRequests.purpose")} description={t("accountRequests.purposeHint")} required error={error("purpose")}>
        <Textarea id="ar-purpose" rows={3} maxLength={1000} value={values.purpose} onChange={(event) => set({ purpose: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * Approve; a 409 SIMILAR_ACCOUNT_EXISTS shows
 * the look-alikes and asks to confirm, then the
 * same request goes again with confirm_similar.
 */
function ApproveSheet({ request, onClose }: { request: AccountRequest; onClose: () => void }) {
  const { t } = useGt();
  const language = useLanguage();
  const showError = useOrgErrorToast();
  const action = useAccountRequestAction();
  const [notes, setNotes] = useState("");
  const [similar, setSimilar] = useState<string[] | null>(null);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("accountRequests.approve")}
      description={t("accountRequests.approveHint", { name: localName({ name_ar: request.proposed_name_ar, name_en: request.proposed_name_en }, language) })}
      submitLabel={similar ? t("accountRequests.approveAnyway") : t("accountRequests.approve")}
      isSubmitting={action.isPending}
      isDirty={Boolean(notes)}
      size="sm"
      onSubmit={async () => {
        try {
          await action.mutateAsync({ id: request.id, action: "approve", body: { confirm_similar: similar ? true : undefined, notes: notes.trim() || undefined } });
          toast.success(t("accountRequests.approved"));
          onClose();
        } catch (failure) {
          if (errorCodeOf(failure) === "SIMILAR_ACCOUNT_EXISTS" && !similar) {
            setSimilar(similarAccountsOf(errorDataOf(failure), language));

            return;
          }

          showError(failure);
        }
      }}
    >
      {similar && (
        <InfoBanner
          tone="warning"
          title={t("accountRequests.similarTitle")}
          description={
            <div className="space-y-1">
              <p>{t("accountRequests.similarHint")}</p>
              {similar.length > 0 && (
                <ul className="list-disc ps-5">
                  {similar.map((name) => <li key={name}><bdi>{name}</bdi></li>)}
                </ul>
              )}
            </div>
          }
        />
      )}
      <FormField id="ar-notes" label={t("common.notes")}>
        <Textarea id="ar-notes" rows={3} maxLength={500} value={notes} onChange={(event) => setNotes(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * ACCOUNT REQUESTS — /organization/account-requests (N6 §1)
 * ==========================================
 *
 * A branch asks the head office for a new
 * sub-account; the head office approves (the
 * account is created) or rejects with a reason.
 */
export function AccountRequestsPage() {
  const { t } = useGt();
  const language = useLanguage();
  const canCreate = useCan(ORG.accountRequestCreate);
  const canApprove = useCan(ORG.accountRequestApprove);
  const branches = useBranchNames();
  const action = useAccountRequestAction();
  const showError = useOrgErrorToast();
  const [branch, setBranch] = useState("");
  const [status, setStatus] = useState("pending_approval");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [approving, setApproving] = useState<AccountRequest | null>(null);
  const [rejecting, setRejecting] = useState<AccountRequest | null>(null);
  const params = useMemo(() => ({ branch_id: branch || undefined, status: status === "all" ? undefined : status }), [branch, status]);
  const query = useAccountRequests(params, page, LIMIT);
  const rows = query.data?.items ?? [];
  const hasActions = canCreate || canApprove;

  const cancelRequest = async (row: AccountRequest) => {
    try {
      await action.mutateAsync({ id: row.id, action: "cancel" });
      toast.success(t("accountRequests.cancelled"));
    } catch (failure) {
      showError(failure);
    }
  };

  return (
    <>
      <ListPageTemplate
        title={t("accountRequests.title")}
        description={t("accountRequests.description")}
        total={query.data?.total}
        primaryAction={
          canCreate ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("accountRequests.add")}
            </Button>
          ) : undefined
        }
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap">
            <FilterBox wide><BranchSelect value={branch} onChange={(id) => { setBranch(id); setPage(1); }} withAll /></FilterBox>
            <FilterBox>
              <Select aria-label={t("common.status")} dir={i18n.dir()} value={status} onValueChange={(value) => { setStatus(value); setPage(1); }} options={[{ value: "all", label: t("common.all") }, ...ACCOUNT_REQUEST_STATUSES.map((value) => ({ value, label: t(`accountRequests.statuses.${value}`) }))]} />
            </FilterBox>
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(branch) || status !== "pending_approval"}
        onClearFilters={() => { setBranch(""); setStatus("pending_approval"); setPage(1); }}
        isEmpty={rows.length === 0}
        empty={{ icon: <FilePlus2 aria-hidden="true" className="size-6" />, title: t("accountRequests.empty"), description: t("accountRequests.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("accountRequests.account")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("accountRequests.purpose")}</TableHead>
                <TableHead>{t("common.date")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
                {hasActions && <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const actions = accountRequestActions(row.status);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <span className="font-semibold text-fg"><bdi>{localName({ name_ar: row.proposed_name_ar, name_en: row.proposed_name_en }, language)}</bdi></span>
                      {row.proposed_parent_account_name && <p className="type-caption text-fg-secondary">{t("accountRequests.under", { name: row.proposed_parent_account_name })}</p>}
                      {row.request_no && <p className="type-caption text-fg-muted"><bdi dir="ltr">{row.request_no}</bdi></p>}
                    </TableCell>
                    <TableCell><bdi>{branches.nameOf(row.requesting_branch_id)}</bdi></TableCell>
                    <TableCell className="max-w-xs">
                      <p className="line-clamp-2 type-body-sm"><bdi>{row.purpose || "—"}</bdi></p>
                      {row.rejection_reason && <p className="type-caption text-danger"><bdi>{row.rejection_reason}</bdi></p>}
                    </TableCell>
                    <TableCell><Day value={row.created_at} /></TableCell>
                    <TableCell><ToneBadge tone={toneOf(ACCOUNT_REQUEST_TONE, row.status)}>{t(`accountRequests.statuses.${row.status}`, { defaultValue: row.status })}</ToneBadge></TableCell>
                    {hasActions && (
                      <TableCell>
                        <div className="flex gap-1">
                          {canApprove && actions.approve && <IconButton variant="ghost" aria-label={t("accountRequests.approve")} icon={<Check />} onClick={() => setApproving(row)} />}
                          {canApprove && actions.reject && <IconButton variant="ghost" aria-label={t("accountRequests.reject")} icon={<X />} onClick={() => setRejecting(row)} />}
                          {canCreate && actions.cancel && <IconButton variant="ghost" aria-label={t("accountRequests.cancel")} icon={<Ban />} disabled={action.isPending} onClick={() => void cancelRequest(row)} />}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <NewRequestSheet initialBranch={branch} onClose={() => setCreating(false)} />}
      {approving && <ApproveSheet request={approving} onClose={() => setApproving(null)} />}
      {rejecting && (
        <ReasonSheet
          title={t("accountRequests.reject")}
          description={t("accountRequests.rejectHint")}
          label={t("common.reason")}
          submitLabel={t("accountRequests.reject")}
          destructive
          onSubmit={async (reason) => {
            await action.mutateAsync({ id: rejecting.id, action: "reject", body: { reason } });
            toast.success(t("accountRequests.rejected"));
          }}
          onClose={() => setRejecting(null)}
        />
      )}
    </>
  );
}
