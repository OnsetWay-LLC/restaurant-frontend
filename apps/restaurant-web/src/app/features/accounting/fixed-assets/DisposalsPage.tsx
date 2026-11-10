import {
  useState,
} from "react";

import {
  PackageX,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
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
} from "../../../templates/ListPageTemplate";

import {
  useStaff,
} from "../../pos/pos-common";

import {
  Amount,
} from "../components/accounting-ui";

import {
  EntryLink,
  FilterBox,
  ToneBadge,
} from "../n7-ui";

import {
  useBranchName,
  useDay,
} from "../n7-hooks";

import {
  useDisposals,
} from "./fixed-assets.api";

import {
  DISPOSAL_STATUSES,
  DISPOSAL_TONE,
} from "./fixed-assets.logic";

import {
  DisposalActions,
} from "./FixedAssetDetailPage";

/*
 * ==========================================
 * DISPOSAL REQUESTS — /accounting/fixed-assets/disposals
 * ==========================================
 *
 * N7 §2: requests to retire an asset. The
 * finance manager (acc.fixed_asset.approve)
 * approves — which posts the entry — or
 * rejects; never their own request. The
 * requester may cancel while pending.
 */
export function DisposalsPage() {
  const { t } = useTranslation("restaurant/accounting");
  const staff = useStaff();
  const branchName = useBranchName();
  const day = useDay();
  const [status, setStatus] = useState("pending");
  const query = useDisposals(status === "all" ? undefined : status);
  const rows = query.data ?? [];

  return (
    <ListPageTemplate
      title={t("fixedAssets.disposals.title")}
      description={t("fixedAssets.disposals.description")}
      total={rows.length}
      filters={
        <FilterBox>
          <Select aria-label={t("n7.status")} dir={i18n.dir()} value={status} onValueChange={setStatus} options={[{ value: "all", label: t("n7.allStatuses") }, ...DISPOSAL_STATUSES.map((value) => ({ value, label: t(`fixedAssets.disposalStatuses.${value}`) }))]} />
        </FilterBox>
      }
      status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
      error={query.error}
      onRetry={() => void query.refetch()}
      isFiltered={status !== "pending"}
      onClearFilters={() => setStatus("pending")}
      isEmpty={rows.length === 0}
      empty={{ icon: <PackageX aria-hidden="true" className="size-6" />, title: t("fixedAssets.disposals.empty"), description: t("fixedAssets.disposals.emptyHint") }}
    >
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t("fixedAssets.asset")}</TableHead>
              <TableHead>{t("fixedAssets.dispose.date")}</TableHead>
              <TableHead>{t("fixedAssets.bookValue")}</TableHead>
              <TableHead>{t("fixedAssets.dispose.proceeds")}</TableHead>
              <TableHead>{t("fixedAssets.disposals.requestedBy")}</TableHead>
              <TableHead>{t("n7.status")}</TableHead>
              <TableHead>{t("n7.entry")}</TableHead>
              <TableHead><span className="sr-only">{t("n7.actions")}</span></TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.id}>
                <TableCell>
                  <Link to={`/accounting/fixed-assets/${row.asset_id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline"><bdi>{row.asset_name ?? t("fixedAssets.asset")}</bdi></Link>
                  <p className="type-caption text-fg-secondary"><bdi>{branchName(row.branch_id)}</bdi></p>
                  {row.reason && <p className="type-caption text-fg-muted"><bdi>{row.reason}</bdi></p>}
                </TableCell>
                <TableCell>{day(row.disposal_date)}</TableCell>
                <TableCell><Amount value={row.book_value ?? null} /></TableCell>
                <TableCell><Amount value={row.proceeds ?? "0"} /></TableCell>
                <TableCell><bdi>{staff.nameOf(row.requested_by)}</bdi></TableCell>
                <TableCell>
                  <ToneBadge tone={DISPOSAL_TONE[row.status]}>{t(`fixedAssets.disposalStatuses.${row.status}`, { defaultValue: "—" })}</ToneBadge>
                  {row.decision_note && <p className="type-caption text-fg-muted"><bdi>{row.decision_note}</bdi></p>}
                </TableCell>
                <TableCell><EntryLink id={row.journal_entry_id} /></TableCell>
                <TableCell><DisposalActions disposal={row} /></TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </ListPageTemplate>
  );
}
