import {
  useState,
} from "react";

import {
  ListFilter,
  Pencil,
  Trash2,
  Users,
} from "lucide-react";

import {
  useNavigate,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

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
  ConfirmDialog,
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
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  CRM,
  useBranchName,
  useDeleteSegment,
  useSegment,
  useSegmentMembers,
  useVipTiers,
  type Segment,
} from "./crm-common";

import {
  useCrmErrorToast,
} from "./crm-errors";

import type {
  SegmentRules,
} from "./crm-logic";

import {
  CustomerLink,
  EmptyLine,
  HealthBadge,
  PhoneText,
  TablePager,
  TableScroll,
} from "./crm-ui";

import {
  SegmentSheet,
} from "./SegmentSheet";

const MEMBER_LIMIT = 50;

function Members({
  segment,
}: {
  segment: Segment;
}) {
  const { t } = useTranslation("restaurant/crm");
  const { format } = useMoney();
  const language = i18n.resolvedLanguage ?? "en";
  const [page, setPage] = useState(1);
  const query = useSegmentMembers(segment.id, { page, limit: MEMBER_LIMIT });
  const rows = query.data?.items ?? [];

  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data) return <Skeleton className="h-40 w-full" />;

  return (
    <div className="space-y-4">
      <p className="type-caption text-fg-secondary">{t("segments.membersHint", { count: query.data.total })}</p>
      {rows.length === 0 ? (
        <EmptyLine>{t("segments.noMembers")}</EmptyLine>
      ) : (
        <TableScroll>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t("customer.name")}</TableHead>
                <TableHead>{t("customer.phone")}</TableHead>
                <TableHead>{t("customers.health")}</TableHead>
                <TableHead className="text-end">{t("customer.orders")}</TableHead>
                <TableHead className="text-end">{t("customer.spend")}</TableHead>
                <TableHead>{t("customer.lastOrder")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell><CustomerLink row={row} /></TableCell>
                  <TableCell><PhoneText phone={row.phone} /></TableCell>
                  <TableCell><HealthBadge code={row.segment_code} /></TableCell>
                  <TableCell className="text-end tabular-nums">{(row.lifetime_orders ?? 0).toLocaleString(language)}</TableCell>
                  <TableCell className="text-end tabular-nums">{format(row.lifetime_spend)}</TableCell>
                  <TableCell>{row.last_order_at ? formatDate(row.last_order_at, language) : "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableScroll>
      )}
      <TablePager page={page} total={query.data.total} limit={MEMBER_LIMIT} onPage={setPage} />
    </div>
  );
}

/*
 * Each rule as a sentence.
 */
function RulesList({
  rules,
  canViewVip,
}: {
  rules: SegmentRules;
  canViewVip: boolean;
}) {
  const { t } = useTranslation("restaurant/crm");
  const { format } = useMoney();
  const branchName = useBranchName();
  const tiers = useVipTiers(canViewVip && Boolean(rules.vip_tier_ids?.length));
  const tierName = (id: string) => tiers.data?.find((tier) => tier.id === id)?.name ?? "—";
  const lines: string[] = [];

  if (rules.min_spend !== undefined) lines.push(t("segments.say.min_spend", { amount: format(rules.min_spend) }));
  if (rules.max_spend !== undefined) lines.push(t("segments.say.max_spend", { amount: format(rules.max_spend) }));
  if (rules.min_visits !== undefined) lines.push(t("segments.say.min_visits", { count: rules.min_visits }));
  if (rules.max_visits !== undefined) lines.push(t("segments.say.max_visits", { count: rules.max_visits }));
  if (rules.last_order_within_days !== undefined) lines.push(t("segments.say.within", { count: rules.last_order_within_days }));
  if (rules.last_order_older_than_days !== undefined) lines.push(t("segments.say.older", { count: rules.last_order_older_than_days }));
  if (rules.branch_id) lines.push(t("segments.say.branch", { branch: branchName(rules.branch_id) }));
  if (rules.health?.length) lines.push(t("segments.say.health", { list: rules.health.map((code) => t(`health.${code}`)).join("، ") }));
  if (rules.vip_tier_ids?.length) lines.push(t("segments.say.vip", { list: rules.vip_tier_ids.map(tierName).join("، ") }));
  if (rules.has_allergy !== undefined) lines.push(t(rules.has_allergy ? "segments.say.allergyYes" : "segments.say.allergyNo"));

  if (!lines.length) return <EmptyLine>{t("segments.noRules")}</EmptyLine>;

  return (
    <ul className="space-y-2 rounded-card border border-border bg-surface p-4">
      {lines.map((line) => (
        <li key={line} className="flex items-start gap-2 type-body-sm text-fg">
          <ListFilter aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-fg-secondary" />
          <span>{line}</span>
        </li>
      ))}
      <li className="type-caption text-fg-secondary">{t("segments.allTogether")}</li>
    </ul>
  );
}

/*
 * ==========================================
 * SEGMENT — /crm/segments/:id (C2 §11)
 * ==========================================
 */
export function SegmentDetailPage() {
  const { t } = useTranslation("restaurant/crm");
  const navigate = useNavigate();
  const showError = useCrmErrorToast();
  const { id = "" } = useParams();
  const query = useSegment(id);
  const segment = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const canManage = useCan(CRM.segmentManage);
  const canViewVip = useCan(CRM.vipView);
  const remove = useDeleteSegment();
  const [sheet, setSheet] = useState<"edit" | "delete" | null>(null);

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !segment ? "loading" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/crm/segments", label: t("segments.back") }}
        header={{
          title: segment ? <bdi>{segment.name}</bdi> : "",
          subtitle: segment?.description ?? undefined,
          status: segment ? <Badge variant={segment.is_active ? "success" : "neutral"}>{t(segment.is_active ? "segments.isActive" : "segments.inactive")}</Badge> : undefined,
          actions: segment && canManage ? (
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" onClick={() => setSheet("edit")}>
                <Pencil aria-hidden="true" className="size-4" />
                {t("common.edit")}
              </Button>
              <Button variant="destructive-outline" onClick={() => setSheet("delete")}>
                <Trash2 aria-hidden="true" className="size-4" />
                {t("common.delete")}
              </Button>
            </div>
          ) : undefined,
        }}
        tabsLabel={t("segments.tabsLabel")}
        tabs={[
          { value: "members", label: t("segments.members"), icon: <Users />, content: segment ? <Members segment={segment} /> : null },
          { value: "rules", label: t("segments.rulesTitle"), icon: <ListFilter />, content: segment ? <RulesList rules={segment.rules ?? {}} canViewVip={canViewVip} /> : null },
        ]}
      />

      {segment && sheet === "edit" && <SegmentSheet segment={segment} canViewVip={canViewVip} onClose={() => setSheet(null)} />}
      {segment && sheet === "delete" && (
        <ConfirmDialog
          open
          onOpenChange={() => setSheet(null)}
          title={t("segments.deleteTitle", { name: segment.name })}
          description={t("segments.deleteHint")}
          cancelLabel={t("common.cancel")}
          confirmLabel={t("common.delete")}
          confirmLoadingLabel={t("common.saving")}
          onConfirm={async () => {
            await remove.mutateAsync(segment.id);
            toast.success(t("segments.deleted"));
            navigate("/crm/segments");
          }}
          onConfirmError={showError}
        />
      )}
    </>
  );
}
