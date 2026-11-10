import {
  useState,
} from "react";

import {
  Plus,
  Scale as ScaleIcon,
} from "lucide-react";

import {
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  useTerminalNames,
} from "../pos/pos-common";

import {
  SCL,
  useBranchName,
  useScales,
} from "./payments-api";

import {
  bridgeAddress,
  formatWeight,
  readingWeight,
} from "./payments.logic";

import type {
  Scale,
} from "./payments-types";

import {
  ScaleSheet,
} from "./ScaleSheets";

import {
  BranchSelect,
  FilterBox,
  OnceSecretSheet,
  TableLink,
  ToneBadge,
} from "./payments-ui";

/*
 * ==========================================
 * SCALES — /payments/scales (N1_PAY §8.1)
 * ==========================================
 *
 * Weighing scales per branch / till. A small
 * bridge program next to each scale sends the
 * readings with its own token.
 */
export function ScalesPage() {
  const { t } = useTranslation("restaurant/payments");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const canManage = useCan(SCL.manage);
  const { selectedBranchId } = useBranchContext();
  const branchName = useBranchName();
  const terminalName = useTerminalNames();
  const [branch, setBranch] = useState("");
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<Scale | null>(null);
  const query = useScales({ branch_id: branch || undefined });
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("scales.title")}
        description={t("scales.description")}
        total={rows.length}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("scales.add")}
            </Button>
          ) : undefined
        }
        filters={
          <FilterBox wide>
            <BranchSelect value={branch} onChange={setBranch} withAll />
          </FilterBox>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(branch)}
        onClearFilters={() => setBranch("")}
        isEmpty={rows.length === 0}
        empty={{ icon: <ScaleIcon aria-hidden="true" className="size-6" />, title: t("scales.empty"), description: t("scales.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("scales.name")}</TableHead>
                <TableHead>{t("common.branch")}</TableHead>
                <TableHead>{t("scales.terminal")}</TableHead>
                <TableHead>{t("scales.lastReading")}</TableHead>
                <TableHead>{t("scales.connection")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <TableLink to={`/payments/scales/${row.id}`}><bdi>{row.name}</bdi></TableLink>
                    <p className="type-caption text-fg-secondary">{t(`scales.protocols.${row.protocol}`, { defaultValue: "—" })}</p>
                  </TableCell>
                  <TableCell><bdi>{branchName(row.branch_id)}</bdi></TableCell>
                  <TableCell>{row.terminal_id ? <bdi>{terminalName(row.terminal_id)}</bdi> : t("scales.noTerminal")}</TableCell>
                  <TableCell className="tabular-nums">
                    <bdi>{formatWeight(readingWeight(row.last_reading), row.last_reading?.unit ?? row.unit, language)}</bdi>
                  </TableCell>
                  <TableCell>
                    <ToneBadge tone={row.is_active === false ? "neutral" : row.online ? "success" : "warning"}>{t(row.is_active === false ? "common.inactive" : row.online ? "scales.online" : "scales.offline")}</ToneBadge>
                    {row.last_seen_at && <p className="type-caption text-fg-secondary">{t("scales.lastSeen", { time: formatDateTime(row.last_seen_at, language) })}</p>}
                    {row.has_bridge_token === false && <p className="type-caption text-warning">{t("scales.noToken")}</p>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <ScaleSheet scale={null} initialBranch={branch || selectedBranchId || ""} onSaved={setCreated} onClose={() => setCreating(false)} />}
      {created && (
        <OnceSecretSheet
          title={t("scales.tokenTitle", { name: created.name })}
          secret={created.bridge_token}
          address={bridgeAddress(created.id)}
          onClose={() => {
            const id = created.id;

            setCreated(null);
            navigate(`/payments/scales/${id}`);
          }}
        />
      )}
    </>
  );
}
