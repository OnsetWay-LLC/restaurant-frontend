import {
  useState,
} from "react";

import {
  ListChecks,
  Plus,
  Trash2,
  Wand2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ConfirmDialog,
  FormField,
  IconButton,
  Input,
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
  todayDay,
} from "../../../lib/calendar-day";

import {
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  ListPageTemplate,
} from "../../../templates/ListPageTemplate";

import {
  accountLabel,
} from "../accounting-logic";

import {
  usePostableAccounts,
} from "../accounting.queries";

import {
  AccountPicker,
} from "../components/accounting-ui";

import {
  useBookParam,
} from "../components/use-book-param";

import {
  BookPicker,
} from "../components/book-picker";

import {
  N7,
} from "../n7-common";

import {
  useN7ErrorToast,
} from "../n7-errors";

import {
  BranchSelect,
} from "../n7-ui";

import {
  useBranchName,
} from "../n7-hooks";

import {
  useApplyCostCenterDefaults,
  useCostCenterDefaults,
  useCostCenterNames,
  useDeleteCostCenterDefault,
  useSaveCostCenterDefault,
} from "./cost-centers.api";

import {
  rangeProblem,
} from "./cost-centers.logic";

import type {
  CostCenterDefault,
} from "./cost-centers.types";

function DefaultSheet({
  bookId,
  onClose,
}: {
  bookId: string | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const accounts = usePostableAccounts(true, bookId);
  const centers = useCostCenterNames();
  const save = useSaveCostCenterDefault();
  const [account, setAccount] = useState("");
  const [branch, setBranch] = useState("");
  const [center, setCenter] = useState("");
  const [tried, setTried] = useState(false);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("costCenters.defaults.add")}
      description={t("costCenters.defaults.addHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(account || center)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (!account || !center) return;

        try {
          await save.mutateAsync({ account_id: account, cost_center_id: center, ...(branch ? { branch_id: branch } : {}) });
          toast.success(t("costCenters.defaults.saved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="ccd-account" label={t("costCenters.defaults.account")} required error={tried && !account ? t("n7.errors.required") : undefined}>
        <AccountPicker id="ccd-account" accounts={accounts.data ?? []} value={account} onChange={setAccount} isInvalid={tried && !account} />
      </FormField>
      <FormField id="ccd-branch" label={t("n7.branch")} description={t("costCenters.defaults.branchHint")}>
        <BranchSelect value={branch} onChange={setBranch} allLabel={t("n7.allBranches")} />
      </FormField>
      <FormField id="ccd-center" label={t("costCenters.center")} required error={tried && !center ? t("n7.errors.required") : undefined}>
        <Select aria-label={t("costCenters.center")} dir={i18n.dir()} value={center} isInvalid={tried && !center} placeholder={t("costCenters.pick")} onValueChange={setCenter} options={centers.options()} />
      </FormField>
    </FormSheet>
  );
}

function ApplySheet({
  onClose,
}: {
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/accounting");
  const showError = useN7ErrorToast();
  const apply = useApplyCostCenterDefaults();
  const today = todayDay();
  const [from, setFrom] = useState(() => `${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const idempotency = useIdempotencyKey();
  const problem = rangeProblem(from, to);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("costCenters.defaults.apply")}
      description={t("costCenters.defaults.applyHint")}
      submitLabel={t("costCenters.defaults.applySubmit")}
      isSubmitting={apply.isPending}
      isDirty={false}
      size="sm"
      onSubmit={async () => {
        if (problem) return;

        try {
          const result = await apply.mutateAsync({ from, to, key: idempotency.key });

          toast.success(t("costCenters.defaults.applied", { count: Number(result?.tagged_lines ?? 0) }));
          onClose();
        } catch (failure) {
          showError(failure);
          idempotency.renewAfter(failure);
        }
      }}
    >
      <FormField id="cca-from" label={t("n7.from")} required error={problem ? t(problem) : undefined}>
        <Input id="cca-from" type="date" dir="ltr" value={from} onChange={(event) => setFrom(event.target.value)} />
      </FormField>
      <FormField id="cca-to" label={t("n7.to")} required>
        <Input id="cca-to" type="date" dir="ltr" value={to} onChange={(event) => setTo(event.target.value)} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * DEFAULT COST CENTERS — /accounting/cost-centers/defaults
 * ==========================================
 *
 * N7 §4: a default center per account (and
 * optionally per branch). "Tag untagged lines"
 * stamps the defaults on a period's lines
 * that have none — safe to run twice.
 */
export function CostCenterDefaultsPage() {
  const { t } = useTranslation("restaurant/accounting");
  const canManage = useCan(N7.centerManage);
  const showError = useN7ErrorToast();
  const { book, openBooks, setBook, bookId } = useBookParam();
  const accounts = usePostableAccounts(Boolean(bookId), bookId);
  const centers = useCostCenterNames();
  const branchName = useBranchName();
  const remove = useDeleteCostCenterDefault();
  const query = useCostCenterDefaults();
  const [adding, setAdding] = useState(false);
  const [applying, setApplying] = useState(false);
  const [removing, setRemoving] = useState<CostCenterDefault | null>(null);
  const rows = query.data ?? [];
  const accountName = (row: CostCenterDefault) => {
    if (row.account_name) return `${row.account_code ? `${row.account_code} · ` : ""}${row.account_name}`;

    const account = (accounts.data ?? []).find((item) => item.id === row.account_id);

    return account ? accountLabel(account) : "—";
  };

  return (
    <>
      <ListPageTemplate
        title={t("costCenters.defaults.title")}
        description={t("costCenters.defaults.description")}
        total={rows.length}
        primaryAction={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setApplying(true)}><Wand2 aria-hidden="true" className="size-4" />{t("costCenters.defaults.apply")}</Button>
              <Button onClick={() => setAdding(true)}><Plus aria-hidden="true" className="size-4" />{t("costCenters.defaults.add")}</Button>
            </div>
          ) : undefined
        }
        filters={<BookPicker id="ccd-book" books={openBooks} value={book} onChange={setBook} />}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <ListChecks aria-hidden="true" className="size-6" />, title: t("costCenters.defaults.empty"), description: t("costCenters.defaults.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("costCenters.defaults.account")}</TableHead>
                <TableHead>{t("n7.branch")}</TableHead>
                <TableHead>{t("costCenters.center")}</TableHead>
                {canManage && <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><bdi>{accountName(row)}</bdi></TableCell>
                  <TableCell><bdi>{row.branch_id ? branchName(row.branch_id) : t("n7.allBranches")}</bdi></TableCell>
                  <TableCell><bdi>{centers.nameOf(row.cost_center_id)}</bdi></TableCell>
                  {canManage && <TableCell><IconButton variant="ghost" aria-label={t("costCenters.defaults.remove")} icon={<Trash2 />} onClick={() => setRemoving(row)} /></TableCell>}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {adding && <DefaultSheet bookId={bookId} onClose={() => setAdding(false)} />}
      {applying && <ApplySheet onClose={() => setApplying(false)} />}
      {removing && (
        <ConfirmDialog
          open
          onOpenChange={(open) => !open && setRemoving(null)}
          title={t("costCenters.defaults.remove")}
          description={t("costCenters.defaults.removeHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("costCenters.defaults.remove")}
          confirmVariant="destructive"
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast.success(t("costCenters.defaults.removed"));
            setRemoving(null);
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
