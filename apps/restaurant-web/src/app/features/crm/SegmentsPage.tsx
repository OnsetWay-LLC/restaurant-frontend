import {
  useState,
} from "react";

import {
  Layers,
  Plus,
  RefreshCw,
} from "lucide-react";

import {
  Link,
  useNavigate,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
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
  CRM,
  useRecalculateHealth,
  useSegments,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import {
  rulesCount,
} from "./crm-logic";

import {
  SegmentSheet,
} from "./SegmentSheet";

/*
 * Run the daily health and VIP check now
 * (crm.segment.manage), with a confirm.
 */
export function RecalculateButton() {
  const { t } = useTranslation("restaurant/crm");
  const showError = useCrmErrorToast();
  const recalc = useRecalculateHealth();
  const [open, setOpen] = useState(false);

  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <RefreshCw aria-hidden="true" className="size-4" />
        {t("health.recalculate")}
      </Button>
      {open && (
        <ConfirmDialog
          open
          onOpenChange={setOpen}
          title={t("health.recalculateTitle")}
          description={t("health.recalculateHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("health.recalculate")}
          confirmLoadingLabel={t("health.recalculating")}
          confirmVariant="primary"
          onConfirm={async () => {
            const result = await recalc.mutateAsync();

            toast.success(t("health.recalculated"), {
              description: t("health.recalculatedDetail", { customers: result?.customers_updated ?? 0, vip: result?.vip_customers_checked ?? 0 }),
            });
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}

/*
 * ==========================================
 * SEGMENTS — /crm/segments (C2 §11)
 * ==========================================
 *
 * Saved groups of customers by rules. There's no
 * export or campaign link yet (gap 5): members
 * are read page by page.
 */
export function SegmentsPage() {
  const { t } = useTranslation("restaurant/crm");
  const navigate = useNavigate();
  const canManage = useCan(CRM.segmentManage);
  const canViewVip = useCan(CRM.vipView);
  const list = useListUrlState();
  const query = useSegments();
  const [creating, setCreating] = useState(false);
  const term = list.search.trim().toLocaleLowerCase();
  const rows = (query.data ?? []).filter((row) => !term || row.name.toLocaleLowerCase().includes(term));
  const language = i18n.resolvedLanguage ?? "en";

  return (
    <>
      <ListPageTemplate
        title={t("segments.title")}
        description={t("segments.description")}
        total={query.data ? rows.length : undefined}
        primaryAction={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <RecalculateButton />
              <Button onClick={() => setCreating(true)}>
                <Plus aria-hidden="true" className="size-4" />
                {t("segments.add")}
              </Button>
            </div>
          ) : undefined
        }
        search={{ value: list.search, onChange: list.setSearch, placeholder: t("segments.search") }}
        status={query.isPending ? "loading" : query.isError ? "error" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        isFiltered={Boolean(list.search)}
        onClearFilters={list.clearAll}
        isEmpty={rows.length === 0}
        empty={{
          icon: <Layers aria-hidden="true" className="size-6" />,
          title: t("segments.empty"),
          description: t("segments.emptyHint"),
        }}
      >
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("segments.name")}</TableHead>
                <TableHead>{t("segments.rulesTitle")}</TableHead>
                <TableHead className="text-end">{t("segments.lastCount")}</TableHead>
                <TableHead>{t("segments.status")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>
                    <Link to={`/crm/segments/${row.id}`} className="font-semibold text-fg underline-offset-4 hover:underline focus-visible:underline">
                      <bdi>{row.name}</bdi>
                    </Link>
                    {row.description && <span className="block max-w-sm truncate type-caption text-fg-secondary">{row.description}</span>}
                  </TableCell>
                  <TableCell>{t("segments.rulesCount", { count: rulesCount(row.rules ?? {}) })}</TableCell>
                  <TableCell className="text-end tabular-nums">{typeof row.last_count === "number" ? row.last_count.toLocaleString(language) : "—"}</TableCell>
                  <TableCell><Badge variant={row.is_active ? "success" : "neutral"}>{t(row.is_active ? "segments.isActive" : "segments.inactive")}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </ListPageTemplate>

      {creating && (
        <SegmentSheet
          segment={null}
          canViewVip={canViewVip}
          onClose={(saved) => {
            setCreating(false);
            if (saved?.id) navigate(`/crm/segments/${saved.id}`);
          }}
        />
      )}
    </>
  );
}
