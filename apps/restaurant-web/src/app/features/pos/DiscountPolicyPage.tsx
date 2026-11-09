import {
  useState,
} from "react";

import {
  Pencil,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  Input,
  PageHeader,
  Select,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  useMoney,
} from "../../lib/money";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useRoleNames,
} from "../security/users/use-role-names";

import {
  useRoleCatalog,
} from "../security/users/users.queries";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  useDiscountPolicy,
  useSaveDiscountRow,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  discountRowBody,
  discountRowProblems,
  type DiscountRowValues,
} from "./pos-logic";

import type {
  PolicyDefault,
} from "./pos-types";

const plain = (value: string | number | null) => (value === null || value === undefined ? "" : String(Number(value)));

function RowSheet({
  branchId,
  row,
  onClose,
}: {
  branchId: string | null;
  row: PolicyDefault | null;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/pos");
  const showError = usePosErrorToast();
  const save = useSaveDiscountRow();
  const roleName = useRoleNames();
  const canRoles = useCan("sec.permission.view");
  const roles = useRoleCatalog(canRoles);
  const [values, setValues] = useState<DiscountRowValues>({ roleCode: row?.role_code ?? "", maxPercent: plain(row?.max_discount_percent ?? null), compLimit: plain(row?.comp_daily_limit ?? null) });
  const [tried, setTried] = useState(false);
  const problems = discountRowProblems(values);
  const shown = (key: keyof DiscountRowValues) => (tried && problems[key] ? t(problems[key]) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={row ? t("discounts.editTitle", { role: roleName(row.role_code) }) : t("discounts.add")}
      description={t("discounts.sheetHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync(discountRowBody(branchId, values));
          toast.success(t("discounts.saved"));
          onClose();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField id="discount-role" label={t("discounts.role")} required error={shown("roleCode")}>
        {row ? (
          <p className="type-body-sm font-semibold text-fg"><bdi>{roleName(row.role_code)}</bdi></p>
        ) : (
          <Select
            aria-label={t("discounts.role")}
            dir={i18n.dir()}
            value={values.roleCode}
            placeholder={t("discounts.chooseRole")}
            onValueChange={(roleCode) => setValues({ ...values, roleCode })}
            options={(roles.data ?? []).filter((role) => role.isActive).map((role) => ({ value: role.code, label: roleName(role.code) }))}
          />
        )}
      </FormField>
      <FormField id="discount-max" label={t("discounts.maxPercent")} description={t("discounts.blankUnlimited")} error={shown("maxPercent")}>
        <Input id="discount-max" inputMode="decimal" dir="ltr" value={values.maxPercent} onChange={(event) => setValues({ ...values, maxPercent: event.target.value })} />
      </FormField>
      <FormField id="discount-comp" label={t("discounts.compLimit")} description={t("discounts.compHint")} error={shown("compLimit")}>
        <Input id="discount-comp" inputMode="decimal" dir="ltr" value={values.compLimit} onChange={(event) => setValues({ ...values, compLimit: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}

/*
 * ==========================================
 * DISCOUNT LIMITS — /pos/discount-policy (§4.6)
 * ==========================================
 *
 * How much each role may discount on its own,
 * and how much hospitality (comp) a day. Above
 * that the POS asks for a manager's PIN.
 */
export function DiscountPolicyPage() {
  const { t } = useTranslation("restaurant/pos");
  const { format } = useMoney();
  const roleName = useRoleNames();
  const { branches } = useBranchContext();
  const [scope, setScope] = useState("all");
  const branchId = scope === "all" ? null : scope;
  const query = useDiscountPolicy(branchId);
  const [editing, setEditing] = useState<PolicyDefault | "new" | null>(null);
  const rows = (query.data?.items ?? []).filter((row) => (branchId ? row.branch_id === branchId : !row.branch_id));
  const percent = (value: string | number | null) => (value === null || value === undefined ? t("discounts.unlimited") : `${Number(value)}%`);
  const comp = (value: string | number | null) => (value === null || value === undefined ? t("discounts.unlimited") : format(value));

  const table = (list: PolicyDefault[], editable: boolean) => (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>{t("discounts.role")}</TableHead>
            <TableHead>{t("discounts.maxPercent")}</TableHead>
            <TableHead>{t("discounts.compLimit")}</TableHead>
            {editable && <TableHead>{t("common.actions")}</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {list.map((row) => (
            <TableRow key={row.role_code}>
              <TableCell><bdi className="font-semibold text-fg">{roleName(row.role_code)}</bdi></TableCell>
              <TableCell>{percent(row.max_discount_percent)}</TableCell>
              <TableCell>{comp(row.comp_daily_limit)}</TableCell>
              {editable && (
                <TableCell>
                  <IconButton variant="ghost" aria-label={t("discounts.editTitle", { role: roleName(row.role_code) })} icon={<Pencil />} onClick={() => setEditing(row)} />
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("discounts.title")}
        description={t("discounts.description")}
        actions={
          <Button onClick={() => setEditing("new")}>
            <Plus aria-hidden="true" className="size-4" />
            {t("discounts.add")}
          </Button>
        }
      />
      <div className="w-full sm:max-w-xs">
        <Select aria-label={t("discounts.scope")} dir={i18n.dir()} value={scope} onValueChange={setScope} options={[{ value: "all", label: t("discounts.general") }, ...branches.map((branch) => ({ value: branch.id, label: branch.name }))]} />
      </div>

      {query.isPending ? (
        <Skeleton className="h-56 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <>
          <Card title={branchId ? t("discounts.branchRows") : t("discounts.generalRows")} description={t("discounts.rowsHint")}>
            {rows.length ? table(rows, true) : <p className="type-body-sm text-fg-secondary">{t("discounts.noRows")}</p>}
          </Card>
          <Card title={t("discounts.defaults")} description={t("discounts.defaultsHint")}>
            {table(query.data?.defaults ?? [], false)}
            <p className="type-caption text-fg-secondary">{t("discounts.othersZero")}</p>
          </Card>
        </>
      )}

      {editing && <RowSheet branchId={branchId} row={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </section>
  );
}
