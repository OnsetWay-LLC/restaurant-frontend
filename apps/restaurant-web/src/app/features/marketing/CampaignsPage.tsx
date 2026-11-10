import {
  useState,
} from "react";

import {
  Megaphone,
  Plus,
  Send,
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
  Button,
  ConfirmDialog,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  useListUrlState,
} from "../../lib/use-list-url-state";

import {
  ListPageTemplate,
} from "../../templates/ListPageTemplate";

import {
  pageCount,
} from "../pos/pos-logic";

import {
  MKT,
  useCampaigns,
  useDispatchRun,
} from "./marketing-common";

import {
  useMktErrorToast,
} from "./marketing-errors";

import {
  CAMPAIGN_STATUSES,
} from "./marketing-logic";

import {
  CampaignSheet,
} from "./CampaignSheet";

import {
  CampaignStatusBadge,
  ChannelBadge,
  FilterSelect,
} from "./marketing-ui";

import {
  useChannelOptions,
} from "./marketing-hooks";

const LIMIT = 50;

/*
 * Run one send cycle now instead of waiting
 * for the 30-second job (campaign.launch).
 */
function DispatchButton() {
  const { t } = useTranslation("restaurant/marketing");
  const showError = useMktErrorToast();
  const run = useDispatchRun();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Send aria-hidden="true" className="size-4" />
        {t("campaigns.dispatch")}
      </Button>
      {open && (
        <ConfirmDialog
          open
          onOpenChange={setOpen}
          title={t("campaigns.dispatchTitle")}
          description={t("campaigns.dispatchHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("campaigns.dispatch")}
          confirmLoadingLabel={t("common.working")}
          confirmVariant="primary"
          onConfirm={async () => {
            await run.mutateAsync();
            toast.success(t("campaigns.dispatched"));
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * CAMPAIGNS — /marketing/campaigns (MKT §6)
 * ==========================================
 */
export function CampaignsPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const navigate = useNavigate();
  const canCreate = useCan(MKT.campaignCreate);
  const canLaunch = useCan(MKT.campaignLaunch);
  const list = useListUrlState(["status", "channel"]);
  const channelOptions = useChannelOptions();
  const query = useCampaigns({ status: list.filters.status, channel: list.filters.channel, q: list.search.trim() || undefined, page: list.page, limit: LIMIT });
  const rows = query.data?.items ?? [];
  const [creating, setCreating] = useState(false);

  return (
    <>
      <ListPageTemplate
        title={t("campaigns.title")}
        description={t("campaigns.description")}
        total={query.data?.total}
        primaryAction={
          canCreate || canLaunch ? (
            <div className="flex flex-wrap gap-2">
              {canLaunch && <DispatchButton />}
              {canCreate && (
                <Button onClick={() => setCreating(true)}>
                  <Plus aria-hidden="true" className="size-4" />
                  {t("campaigns.add")}
                </Button>
              )}
            </div>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("campaigns.search") }}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <FilterSelect
              label={t("campaigns.status")}
              value={list.filters.status ?? ""}
              onChange={(value) => list.setFilter("status", value || null)}
              options={CAMPAIGN_STATUSES.map((status) => ({ value: status, label: t(`campaignStatus.${status}`) }))}
              allLabel={t("common.allStates")}
            />
            <FilterSelect label={t("campaigns.fields.channel")} value={list.filters.channel ?? ""} onChange={(value) => list.setFilter("channel", value || null)} options={channelOptions} allLabel={t("common.allChannels")} />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || list.filters.status || list.filters.channel)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <Megaphone aria-hidden="true" className="size-6" />, title: t("campaigns.empty"), description: t("campaigns.emptyHint") }}
        pagination={query.data ? { page: list.page, pageCount: pageCount(query.data.total, LIMIT), onPageChange: list.setPage } : undefined}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("campaigns.fields.name")}</TableHead>
                <TableHead>{t("campaigns.fields.channel")}</TableHead>
                <TableHead>{t("campaigns.fields.audience_type")}</TableHead>
                <TableHead>{t("campaigns.status")}</TableHead>
                <TableHead>{t("campaigns.when")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => {
                const when = row.completed_at ?? row.started_at ?? row.scheduled_at ?? row.created_at ?? null;

                return (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Link to={`/marketing/campaigns/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                        <bdi>{row.name}</bdi>
                      </Link>
                    </TableCell>
                    <TableCell><ChannelBadge channel={row.channel} /></TableCell>
                    <TableCell>{t(`audience.${row.audience_type}`)}</TableCell>
                    <TableCell><CampaignStatusBadge status={row.status} /></TableCell>
                    <TableCell>{when ? formatDateTime(when, language) : "—"}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && (
        <CampaignSheet
          campaign={null}
          onClose={(saved) => {
            setCreating(false);
            if (saved?.id) navigate(`/marketing/campaigns/${saved.id}`);
          }}
        />
      )}
    </>
  );
}
