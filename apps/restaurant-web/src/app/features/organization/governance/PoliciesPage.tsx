import {
  useState,
} from "react";

import {
  Download,
  FilePenLine,
  History,
  Plus,
  ScrollText,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  todayDay,
} from "@onsetway/app-kit";

import {
  i18n,
} from "@onsetway/i18n";

import {
  Button,
  IconButton,
  Input,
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
  ORG,
  exportPolicyAudit,
  usePolicies,
  usePolicyAudit,
  usePolicyResolve,
} from "./governance-api";

import {
  useOrgErrorToast,
} from "./governance-errors";

import type {
  Policy,
} from "./governance-types";

import {
  BranchSelect,
  Day,
  DayFilter,
  Fact,
  FilterBox,
  PolicyValue,
  TabbedPage,
  TableState,
} from "./governance-ui";

import {
  useBranchNames,
  useGt,
} from "./governance-hooks";

import {
  PolicySheet,
} from "./policy-ui";

function PoliciesTab({ onCreate, onVersion }: { onCreate?: () => void; onVersion?: (policy: Policy) => void }) {
  const { t } = useGt();
  const query = usePolicies();
  const [search, setSearch] = useState("");
  const rows = (query.data ?? []).filter((row) => !search.trim() || row.policy_key.includes(search.trim().toLowerCase()) || (row.description ?? "").toLowerCase().includes(search.trim().toLowerCase()));

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <FilterBox wide>
          <Input type="search" aria-label={t("policies.search")} placeholder={t("policies.search")} value={search} onChange={(event) => setSearch(event.target.value)} />
        </FilterBox>
        {onCreate && (
          <Button onClick={onCreate}>
            <Plus aria-hidden="true" className="size-4" />
            {t("policies.add")}
          </Button>
        )}
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("policies.empty")} emptyHint={t("policies.emptyHint")} icon={<ScrollText aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("policies.policy")}</TableHead>
              <TableHead>{t("policies.type")}</TableHead>
              <TableHead>{t("policies.value")}</TableHead>
              <TableHead>{t("policies.effectiveFrom")}</TableHead>
              <TableHead>{t("policies.version")}</TableHead>
              <TableHead><span className="sr-only">{t("common.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/organization/policies/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                    <bdi dir="ltr" className="font-mono">{row.policy_key}</bdi>
                  </Link>
                  {row.description && <p className="type-caption text-fg-secondary"><bdi>{row.description}</bdi></p>}
                </TableCell>
                <TableCell>{t(`policies.types.${row.policy_type}`, { defaultValue: row.policy_type })}</TableCell>
                <TableCell><PolicyValue type={row.policy_type} value={row.value} /></TableCell>
                <TableCell><Day value={row.effective_from} /></TableCell>
                <TableCell className="tabular-nums">{row.version_no ?? "—"}</TableCell>
                <TableCell>
                  <div className="flex gap-1">
                    {onVersion && <IconButton variant="ghost" aria-label={t("policies.newVersion")} icon={<FilePenLine />} onClick={() => onVersion(row)} />}
                    <Link to={`/organization/policies/${row.id}`} aria-label={t("policies.open")} title={t("policies.open")} className="inline-flex size-9 items-center justify-center rounded-button text-fg-secondary hover:bg-surface-muted hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring">
                      <History aria-hidden="true" className="size-4" />
                    </Link>
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableState>
    </div>
  );
}

/*
 * The value a branch actually gets on a day,
 * after inheritance and overrides.
 */
function ResolveTab() {
  const { t } = useGt();
  const policies = usePolicies();
  const branches = useBranchNames();
  const [key, setKey] = useState("");
  const [branch, setBranch] = useState("");
  const [at, setAt] = useState(todayDay());
  const query = usePolicyResolve(key, branch, at);
  const policy = (policies.data ?? []).find((row) => row.policy_key === key);
  const result = query.data;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <FilterBox wide>
          <Select aria-label={t("policies.policy")} dir={i18n.dir()} value={key} placeholder={t("policies.choosePolicy")} onValueChange={setKey} options={(policies.data ?? []).map((row) => ({ value: row.policy_key, label: row.description ? `${row.policy_key} · ${row.description}` : row.policy_key }))} />
        </FilterBox>
        <FilterBox wide><BranchSelect value={branch} onChange={setBranch} /></FilterBox>
        <DayFilter id="resolve-at" label={t("policies.at")} value={at} onChange={setAt} />
      </div>
      {!key || !branch ? (
        <p className="type-body-sm text-fg-secondary">{t("policies.resolveHint")}</p>
      ) : query.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <dl className="grid gap-4 rounded-card border border-border bg-surface p-4 sm:grid-cols-2 lg:grid-cols-4">
          <Fact label={t("policies.effectiveValue")} value={<PolicyValue type={result?.policy_type ?? policy?.policy_type} value={result?.value} />} />
          <Fact label={t("policies.source")} value={result?.source ? t(`policies.sources.${result.source}`, { defaultValue: result.source }) : "—"} />
          <Fact label={t("policies.sourceBranch")} value={result?.source_branch_id ? <bdi>{branches.nameOf(result.source_branch_id)}</bdi> : "—"} />
          <Fact label={t("overrides.expires")} value={<Day value={result?.expires_at} />} />
        </dl>
      )}
    </div>
  );
}

function AuditTab() {
  const { t } = useGt();
  const showError = useOrgErrorToast();
  const branches = useBranchNames();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [branch, setBranch] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const params = { from: from || undefined, to: to || undefined, branch_id: branch || undefined, key: key.trim() || undefined };
  const query = usePolicyAudit(params);
  const rows = query.data ?? [];

  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
        <DayFilter id="audit-from" label={t("common.from")} value={from} onChange={setFrom} />
        <DayFilter id="audit-to" label={t("common.to")} value={to} onChange={setTo} />
        <FilterBox wide><BranchSelect value={branch} onChange={setBranch} withAll /></FilterBox>
        <FilterBox>
          <Input dir="ltr" aria-label={t("policies.key")} placeholder={t("policies.key")} value={key} onChange={(event) => setKey(event.target.value)} />
        </FilterBox>
        <Button
          variant="secondary"
          disabled={busy}
          onClick={async () => {
            setBusy(true);

            try {
              await exportPolicyAudit(params);
              toast.success(t("common.downloaded"));
            } catch (failure) {
              showError(failure);
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          {t("common.export")}
        </Button>
      </div>
      <TableState query={query} isEmpty={rows.length === 0} emptyTitle={t("audit.empty")} icon={<ScrollText aria-hidden="true" className="size-6" />}>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("common.date")}</TableHead>
              <TableHead>{t("policies.policy")}</TableHead>
              <TableHead>{t("audit.action")}</TableHead>
              <TableHead>{t("common.branch")}</TableHead>
              <TableHead>{t("audit.change")}</TableHead>
              <TableHead>{t("audit.by")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row, index) => (
              <TableRow key={row.id ?? index}>
                <TableCell><Day value={row.created_at} /></TableCell>
                <TableCell><bdi dir="ltr" className="font-mono">{row.policy_key ?? "—"}</bdi></TableCell>
                <TableCell>{row.action ? t(`audit.actions.${row.action}`, { defaultValue: row.action }) : "—"}</TableCell>
                <TableCell><bdi>{row.branch_id ? branches.nameOf(row.branch_id) : t("common.wholeRestaurant")}</bdi></TableCell>
                <TableCell>
                  <div className="flex flex-wrap items-center gap-1">
                    <PolicyValue type={undefined} value={row.old_value} />
                    <span aria-hidden="true" className="text-fg-muted rtl:rotate-180">→</span>
                    <PolicyValue type={undefined} value={row.new_value} />
                  </div>
                  {row.reason && <p className="type-caption text-fg-secondary"><bdi>{row.reason}</bdi></p>}
                </TableCell>
                <TableCell><bdi>{row.actor_name ?? "—"}</bdi></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableState>
    </div>
  );
}

/*
 * ==========================================
 * POLICIES — /organization/policies (N6 §2)
 * ==========================================
 *
 * Head-office policies inherited down the
 * branch tree; a branch may get an approved
 * override for a while. Every change is a new
 * version and lands in the audit.
 */
export function PoliciesPage() {
  const { t } = useGt();
  const canConfigure = useCan(ORG.policyConfigure);
  const [editing, setEditing] = useState<Policy | null | undefined>(undefined);

  return (
    <>
      <TabbedPage
        title={t("policies.title")}
        description={t("policies.description")}
        tabs={[
          { value: "list", label: t("policies.tabs.list"), content: <PoliciesTab onCreate={canConfigure ? () => setEditing(null) : undefined} onVersion={canConfigure ? setEditing : undefined} /> },
          { value: "resolve", label: t("policies.tabs.resolve"), content: <ResolveTab /> },
          { value: "audit", label: t("policies.tabs.audit"), content: <AuditTab /> },
        ]}
      />
      {editing !== undefined && <PolicySheet policy={editing} onClose={() => setEditing(undefined)} />}
    </>
  );
}
