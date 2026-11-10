import {
  useState,
} from "react";

import {
  Landmark,
  Plus,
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
  Button,
  Select,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  BNK,
  useBankAccounts,
} from "./banking-api";

import {
  pageCount,
} from "./banking.logic";

import {
  FilterBox,
  TableLink,
  ToneBadge,
} from "./banking-ui";

import {
  BankAccountSheet,
} from "./BankAccountSheet";

const LIMIT = 50;

/*
 * ==========================================
 * BANK ACCOUNTS — /banking/accounts (W1 §2)
 * ==========================================
 *
 * Each bank account sits on one ledger asset
 * account (and so in that account's book).
 */
export function BankAccountsPage() {
  const { t } = useTranslation("restaurant/banking");
  const language = i18n.resolvedLanguage ?? "en";
  const canConfigure = useCan(BNK.accountConfigure);
  const [active, setActive] = useState("true");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const query = useBankAccounts({ is_active: active === "all" ? undefined : active === "true", page, limit: LIMIT });
  const rows = query.data?.items ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("accounts.title")}
        description={t("accounts.description")}
        total={query.data?.total}
        primaryAction={
          canConfigure ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("accounts.add")}
            </Button>
          ) : undefined
        }
        filters={
          <FilterBox>
            <Select
              aria-label={t("common.status")}
              dir={i18n.dir()}
              value={active}
              onValueChange={(value) => { setActive(value); setPage(1); }}
              options={[{ value: "true", label: t("common.active") }, { value: "false", label: t("common.inactive") }, { value: "all", label: t("common.all") }]}
            />
          </FilterBox>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={active !== "true"}
        onClearFilters={() => setActive("true")}
        isEmpty={rows.length === 0}
        empty={{ icon: <Landmark aria-hidden="true" className="size-6" />, title: t("accounts.empty"), description: t("accounts.emptyHint") }}
        pagination={{ page, pageCount: pageCount(query.data?.total ?? 0, LIMIT), onPageChange: setPage }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("accounts.account")}</TableHead>
                <TableHead>{t("accounts.accountNumber")}</TableHead>
                <TableHead>{t("accounts.glAccount")}</TableHead>
                <TableHead>{t("accounts.reconciledThrough")}</TableHead>
                <TableHead>{t("accounts.pendingItems")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <TableLink to={`/banking/accounts/${row.id}`}><bdi>{row.account_name || row.bank_name}</bdi></TableLink>
                    <p className="type-caption text-fg-secondary"><bdi>{row.account_name ? row.bank_name : null}</bdi> <bdi dir="ltr">{row.currency_code}</bdi></p>
                  </TableCell>
                  <TableCell><bdi dir="ltr">{row.account_number}</bdi></TableCell>
                  <TableCell><bdi>{[row.gl_account_code, row.gl_account_name].filter(Boolean).join(" · ") || "—"}</bdi></TableCell>
                  <TableCell>{row.reconciled_through ? formatDay(row.reconciled_through, language) : t("accounts.never")}</TableCell>
                  <TableCell className="tabular-nums">{(row.pending_items ?? 0).toLocaleString(language)}</TableCell>
                  <TableCell><ToneBadge tone={row.is_active === false ? "neutral" : "success"}>{t(row.is_active === false ? "common.inactive" : "common.active")}</ToneBadge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <BankAccountSheet account={null} onClose={() => setCreating(false)} />}
    </>
  );
}
