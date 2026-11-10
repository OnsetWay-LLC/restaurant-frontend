import {
  useState,
} from "react";

import {
  BarChart3,
  CheckCircle2,
  FlaskConical,
  GitBranch,
  History,
  Info,
  Pencil,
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
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
} from "@onsetway/ui";

import {
  useHeadOfficeCan,
} from "../../lib/use-head-office-can";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  PRM,
  useApprovals,
  usePromotion,
  type Promotion,
} from "./promotions-common";

import {
  language,
} from "./promotions-hooks";

import {
  lifecycleActions,
  promoName,
  readApprovals,
  type LifecycleAction,
} from "./promotions.logic";

import {
  PromotionActionSheet,
  type SheetAction,
} from "./PromotionActionSheet";

import {
  ApprovalsTab,
  AuditTab,
  OverviewTab,
  PerformanceTab,
  SimulationTab,
  VersionsTab,
} from "./PromotionTabs";

import {
  StatusBadge,
} from "./promotions-ui";

/*
 * Which permission each step needs (§1, §10).
 */
const ACTION_PERMISSION: Record<LifecycleAction, string> = {
  edit: PRM.update,
  delete: PRM.update,
  submit: PRM.submit,
  approve: PRM.approve,
  approveFinance: PRM.approveFinance,
  reject: PRM.approve,
  publish: PRM.publish,
  pause: PRM.publish,
  resume: PRM.publish,
  archive: PRM.publish,
  newVersion: PRM.update,
};

function useAllowed() {
  const can = {
    [PRM.update]: useHeadOfficeCan(PRM.update),
    [PRM.submit]: useHeadOfficeCan(PRM.submit),
    [PRM.approve]: useHeadOfficeCan(PRM.approve),
    [PRM.approveFinance]: useHeadOfficeCan(PRM.approveFinance),
    [PRM.publish]: useHeadOfficeCan(PRM.publish),
  } as Record<string, boolean>;

  return (action: LifecycleAction) => Boolean(can[ACTION_PERMISSION[action]]);
}

function Actions({
  promotion,
  onAction,
}: {
  promotion: Promotion;
  onAction: (action: SheetAction) => void;
}) {
  const { t } = useTranslation("restaurant/promotions");
  const navigate = useNavigate();
  const allowed = useAllowed();
  const approvals = useApprovals(promotion.id, promotion.status === "pending_approval");
  const state = readApprovals(approvals.data);
  const actions = lifecycleActions(promotion.status, { ...state, needsFinance: state.needsFinance || Boolean(promotion.requires_finance_approval) }).filter(allowed);

  if (!actions.length) return null;

  return (
    <div className="flex flex-wrap gap-2">
      {actions.map((action) =>
        action === "edit" ? (
          <Button key={action} variant="outline" onClick={() => navigate(`/promotions/${promotion.id}/edit`)}>
            <Pencil aria-hidden="true" className="size-4" />
            {t("actions.edit")}
          </Button>
        ) : (
          <Button key={action} variant={action === "delete" || action === "reject" ? "destructive-outline" : action === "pause" || action === "archive" || action === "newVersion" ? "outline" : "primary"} onClick={() => onAction(action)}>
            {t(`actions.${action}`)}
          </Button>
        ),
      )}
    </div>
  );
}

/*
 * ==========================================
 * PROMOTION — /promotions/:id (PRM §1–§7)
 * ==========================================
 *
 * The promotion's state and next steps, its
 * definition, approvals, versions, simulation &
 * margin, performance and audit trail.
 */
export function PromotionDetailPage() {
  const { t } = useTranslation("restaurant/promotions");
  const { id = "" } = useParams();
  const query = usePromotion(id);
  const promotion = query.data && !query.isPlaceholderData ? query.data : undefined;
  const notFound = query.isError && toApiError(query.error).status === 404;
  const canSimulate = useCan(PRM.simulate);
  const canReports = useCan(PRM.reportView);
  const canAudit = useCan(PRM.auditView);
  const [action, setAction] = useState<SheetAction | null>(null);
  const lang = language();

  return (
    <>
      <DetailPageTemplate
        status={notFound ? "notFound" : query.isError ? "error" : !promotion ? "loading" : "ready"}
        error={query.error}
        onRetry={() => {
          void query.refetch();
        }}
        back={{ to: "/promotions", label: t("detail.back") }}
        header={{
          title: promotion ? <bdi>{promoName(promotion, lang)}</bdi> : "",
          subtitle: promotion ? t(`types.${promotion.promo_type}`, { defaultValue: promotion.promo_type }) : undefined,
          status: promotion ? <StatusBadge status={promotion.status} /> : undefined,
          actions: promotion ? <Actions promotion={promotion} onAction={setAction} /> : undefined,
        }}
        tabsLabel={t("detail.tabs")}
        tabs={[
          { value: "overview", label: t("detail.overview"), icon: <Info />, content: promotion ? <OverviewTab promotion={promotion} /> : null },
          { value: "approvals", label: t("detail.approvals"), icon: <CheckCircle2 />, content: promotion ? <ApprovalsTab promotion={promotion} /> : null },
          { value: "versions", label: t("detail.versions"), icon: <GitBranch />, content: promotion ? <VersionsTab promotion={promotion} /> : null },
          { value: "simulation", label: t("detail.simulation"), icon: <FlaskConical />, hidden: !canSimulate, content: promotion ? <SimulationTab promotion={promotion} /> : null },
          { value: "performance", label: t("detail.performance"), icon: <BarChart3 />, hidden: !canReports, content: promotion ? <PerformanceTab promotion={promotion} /> : null },
          { value: "audit", label: t("detail.audit"), icon: <History />, hidden: !canAudit, content: promotion ? <AuditTab promotion={promotion} /> : null },
        ]}
      />
      {promotion && action && <PromotionActionSheet promotion={promotion} action={action} onClose={() => setAction(null)} />}
    </>
  );
}
