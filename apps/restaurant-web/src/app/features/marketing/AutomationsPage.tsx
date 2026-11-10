import {
  useState,
} from "react";

import {
  Plus,
  Workflow,
} from "lucide-react";

import {
  Link,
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
  Badge,
  Button,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  AutomationSheet,
} from "./AutomationSheet";

import {
  MKT,
  useAutomations,
} from "./marketing-common";

import {
  useTriggerLine,
} from "./marketing-hooks";

import {
  ChannelBadge,
} from "./marketing-ui";

/*
 * ==========================================
 * AUTOMATIONS — /marketing/automations (MKT §8)
 * ==========================================
 */
export function AutomationsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const canManage = useCan(MKT.automationManage);
  const list = useListUrlState();
  const query = useAutomations();
  const triggerLine = useTriggerLine();
  const term = list.search.trim().toLocaleLowerCase();
  const rows = (query.data ?? []).filter((row) => !term || row.name.toLocaleLowerCase().includes(term));
  const [creating, setCreating] = useState(false);

  return (
    <>
      <ListPageTemplate
        title={t("automations.title")}
        description={t("automations.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canManage ? (
            <Button onClick={() => setCreating(true)}>
              <Plus aria-hidden="true" className="size-4" />
              {t("automations.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("automations.search") }}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Workflow aria-hidden="true" className="size-6" />, title: t("automations.empty"), description: t("automations.emptyHint") }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("automations.fields.name")}</TableHead>
                <TableHead>{t("automations.fields.trigger_type")}</TableHead>
                <TableHead>{t("campaigns.fields.channel")}</TableHead>
                <TableHead>{t("automations.status")}</TableHead>
                <TableHead>{t("automations.lastRun")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/marketing/automations/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                      <bdi>{row.name}</bdi>
                    </Link>
                  </TableCell>
                  <TableCell>{triggerLine(row)}</TableCell>
                  <TableCell><ChannelBadge channel={row.channel} /></TableCell>
                  <TableCell><Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "automations.on" : "automations.off")}</Badge></TableCell>
                  <TableCell>{row.last_run_at ? formatDateTime(row.last_run_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && (
        <AutomationSheet
          automation={null}
          onClose={(saved) => {
            setCreating(false);
            if (saved?.id) navigate(`/marketing/automations/${saved.id}`);
          }}
        />
      )}
    </>
  );
}
