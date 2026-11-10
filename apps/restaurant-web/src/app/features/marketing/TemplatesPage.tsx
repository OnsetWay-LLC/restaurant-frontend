import {
  useState,
} from "react";

import {
  FileText,
  Plus,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDate,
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
  pageCount,
} from "../pos/pos-logic";

import {
  MKT,
  useTemplates,
  type Template,
} from "./marketing-common";

import {
  ChannelBadge,
  FilterSelect,
} from "./marketing-ui";

import {
  useChannelOptions,
} from "./marketing-hooks";

import {
  TemplateSheet,
  TemplateSheetById,
} from "./TemplateSheet";

const LIMIT = 50;

/*
 * ==========================================
 * TEMPLATES — /marketing/templates (MKT §3)
 * ==========================================
 */
export function TemplatesPage() {
  const { t } = useTranslation("restaurant/marketing");
  const language = i18n.resolvedLanguage ?? "en";
  const canManage = useCan(MKT.templateManage);
  const list = useListUrlState(["channel", "active"]);
  const channelOptions = useChannelOptions();
  const active = list.filters.active;
  const query = useTemplates({ channel: list.filters.channel, is_active: active === "yes" ? true : active === "no" ? false : undefined, page: list.page, limit: LIMIT });
  const term = list.search.trim().toLocaleLowerCase();
  const rows = (query.data?.items ?? []).filter((row) => !term || row.name.toLocaleLowerCase().includes(term));
  const [sheet, setSheet] = useState<Template | "new" | null>(null);

  return (
    <>
      <ListPageTemplate
        title={t("templates.title")}
        description={t("templates.description")}
        total={query.data?.total}
        primaryAction={
          canManage ? (
            <Button onClick={() => setSheet("new")}>
              <Plus aria-hidden="true" className="size-4" />
              {t("templates.add")}
            </Button>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("templates.search") }}
        filters={
          <div className="flex w-full flex-col gap-2 sm:flex-row">
            <FilterSelect label={t("templates.channel")} value={list.filters.channel ?? ""} onChange={(value) => list.setFilter("channel", value || null)} options={channelOptions} allLabel={t("common.allChannels")} />
            <FilterSelect
              label={t("templates.status")}
              value={active ?? ""}
              onChange={(value) => list.setFilter("active", value || null)}
              options={[{ value: "yes", label: t("templates.isActive") }, { value: "no", label: t("templates.inactive") }]}
              allLabel={t("common.allStates")}
            />
          </div>
        }
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        isFiltered={Boolean(list.search || list.filters.channel || active)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{ icon: <FileText aria-hidden="true" className="size-6" />, title: t("templates.empty"), description: t("templates.emptyHint") }}
        pagination={query.data ? { page: list.page, pageCount: pageCount(query.data.total, LIMIT), onPageChange: list.setPage } : undefined}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("templates.name")}</TableHead>
                <TableHead>{t("templates.channel")}</TableHead>
                <TableHead>{t("templates.class")}</TableHead>
                <TableHead>{t("templates.languages")}</TableHead>
                <TableHead>{t("templates.status")}</TableHead>
                <TableHead>{t("common.updated")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <button type="button" className="text-start font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline" onClick={() => setSheet(row)}>
                      <bdi>{row.name}</bdi>
                    </button>
                  </TableCell>
                  <TableCell><ChannelBadge channel={row.channel} /></TableCell>
                  <TableCell>{t(`classes.${row.message_class ?? "marketing"}`)}</TableCell>
                  <TableCell>{[row.body_ar ? t("locales.ar") : null, row.body_en ? t("locales.en") : null].filter(Boolean).join("، ") || "—"}</TableCell>
                  <TableCell><Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "templates.isActive" : "templates.inactive")}</Badge></TableCell>
                  <TableCell>{row.updated_at ? formatDate(row.updated_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {sheet === "new" && <TemplateSheet template={null} onClose={() => setSheet(null)} />}
      {sheet && sheet !== "new" && <TemplateSheetById row={sheet} readOnly={!canManage} onClose={() => setSheet(null)} />}
    </>
  );
}
