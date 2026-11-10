import type {
  ReactNode,
} from "react";

import {
  BarChart3,
  Banknote,
  FileSpreadsheet,
  GitCompareArrows,
  MessageSquareWarning,
  RefreshCcwDot,
  Settings2,
} from "lucide-react";

import {
  useSearchParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  PageHeader,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  CyclesTab,
} from "./CyclesTab";

import {
  DisputesTab,
} from "./DisputesTab";

import {
  OpsSettingsTab,
} from "./OpsSettingsTab";

import {
  PayoutsTab,
} from "./PayoutsTab";

import {
  ReconTab,
} from "./ReconTab";

import {
  ReportsTab,
} from "./ReportsTab";

import {
  StatementsTab,
} from "./StatementsTab";

/*
 * ==========================================
 * PLATFORM SETTLEMENT — /delivery/settlement
 * ==========================================
 *
 * D1_DLV §6–§7: what the platforms owe us
 * and what they paid — statements,
 * differences, disputes, cycles, payouts,
 * reports and the operating settings. Each
 * tab shows only with its permission.
 */
const TABS = ["statements", "recon", "disputes", "cycles", "payouts", "reports", "settings"] as const;
type TabKey = (typeof TABS)[number];

const TAB_ICON: Record<TabKey, ReactNode> = {
  statements: <FileSpreadsheet className="size-4" />,
  recon: <GitCompareArrows className="size-4" />,
  disputes: <MessageSquareWarning className="size-4" />,
  cycles: <RefreshCcwDot className="size-4" />,
  payouts: <Banknote className="size-4" />,
  reports: <BarChart3 className="size-4" />,
  settings: <Settings2 className="size-4" />,
};

const TAB_BODY: Record<TabKey, () => ReactNode> = {
  statements: () => <StatementsTab />,
  recon: () => <ReconTab />,
  disputes: () => <DisputesTab />,
  cycles: () => <CyclesTab />,
  payouts: () => <PayoutsTab />,
  reports: () => <ReportsTab />,
  settings: () => <OpsSettingsTab />,
};

export function DeliverySettlementPage() {
  const { t } = useTranslation("restaurant/delivery");
  const [params, setParams] = useSearchParams();
  const statementView = useCan(DLV_OPS.statementView);
  const reconView = useCan(DLV_OPS.reconView);
  const disputeManage = useCan(DLV_OPS.disputeManage);
  const disputeApprove = useCan(DLV_OPS.disputeApprove);
  const cycleView = useCan(DLV_OPS.cycleView);
  const reportView = useCan(DLV_OPS.reportView);
  const opsConfigure = useCan(DLV_OPS.opsConfigure);
  const taxInvoice = useCan(DLV_OPS.taxInvoiceManage);
  const allowed: Record<TabKey, boolean> = {
    statements: statementView,
    recon: reconView,
    disputes: disputeManage || disputeApprove || reconView,
    cycles: cycleView,
    payouts: cycleView,
    reports: reportView,
    settings: opsConfigure || taxInvoice,
  };
  const visible = TABS.filter((key) => allowed[key]);
  const wanted = params.get("tab") as TabKey | null;
  const tab = wanted && visible.includes(wanted) ? wanted : visible[0];

  return (
    <section className="space-y-5">
      <PageHeader title={t("settlement.title")} description={t("settlement.description")} />
      {!tab ? (
        <EmptyState title={t("settlement.noAccess")} />
      ) : (
        <Tabs
          dir={i18n.dir()}
          value={tab}
          onValueChange={(value) =>
            setParams(
              (current) => {
                const next = new URLSearchParams(current);

                next.set("tab", value);

                return next;
              },
              { replace: true },
            )
          }
        >
          <TabsList aria-label={t("settlement.title")}>
            {visible.map((key) => (
              <TabsTrigger key={key} value={key} icon={TAB_ICON[key]}>{t(`settlement.tabs.${key}`)}</TabsTrigger>
            ))}
          </TabsList>
          {visible.map((key) => (
            <TabsContent key={key} value={key} className="pt-5">
              {TAB_BODY[key]()}
            </TabsContent>
          ))}
        </Tabs>
      )}
    </section>
  );
}
