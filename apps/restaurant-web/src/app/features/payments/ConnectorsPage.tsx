import {
  useState,
} from "react";

import {
  Plug,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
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
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  ConnectorSheet,
} from "./ConnectorSheets";

import {
  CNX,
  useConnectors,
} from "./payments-api";

import {
  connectorEnabled,
} from "./payments.logic";

import {
  TableLink,
  ToneBadge,
} from "./payments-ui";

/*
 * ==========================================
 * API CONNECTORS — /payments/connectors (N1_PAY §7)
 * ==========================================
 *
 * Any outside HTTPS API (JSON): base address,
 * sign-in method, endpoints with templates.
 * Credentials are write-only.
 */
export function ConnectorsPage() {
  const { t } = useTranslation("restaurant/payments");
  const canManage = useCan(CNX.manage);
  const query = useConnectors();
  const [creating, setCreating] = useState(false);
  const rows = query.data ?? [];

  return (
    <>
      <ListPageTemplate
        title={t("connectors.title")}
        description={t("connectors.description")}
        total={rows.length}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("connectors.add")}
            </Button>
          ) : undefined
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isEmpty={rows.length === 0}
        empty={{ icon: <Plug aria-hidden="true" className="size-6" />, title: t("connectors.empty"), description: t("connectors.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("connectors.name")}</TableHead>
                <TableHead>{t("connectors.baseUrl")}</TableHead>
                <TableHead>{t("connectors.authType")}</TableHead>
                <TableHead>{t("common.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const enabled = connectorEnabled(row);

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <TableLink to={`/payments/connectors/${row.id}`}><bdi>{row.name}</bdi></TableLink>
                      {row.description && <p className="line-clamp-1 type-caption text-fg-secondary"><bdi>{row.description}</bdi></p>}
                    </TableCell>
                    <TableCell><bdi dir="ltr" className="break-all type-body-sm">{row.base_url}</bdi></TableCell>
                    <TableCell>{t(`connectors.auth.${row.auth_type}`, { defaultValue: "—" })}</TableCell>
                    <TableCell><ToneBadge tone={enabled ? "success" : "neutral"}>{t(enabled ? "common.enabled" : "common.disabled")}</ToneBadge></TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && <ConnectorSheet connector={null} onClose={() => setCreating(false)} />}
    </>
  );
}
