import type {
  ReactNode,
} from "react";

import {
  Building2,
  Calculator,
  CalendarRange,
  CircleAlert,
  CircleCheck,
  HandPlatter,
  Layers,
  Percent,
  ScrollText,
  TriangleAlert,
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
  Button,
  PageHeader,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@onsetway/ui";

import {
  isolate,
} from "@onsetway/app-kit";

import {
  useCountryName,
} from "./components/use-country-name";

import {
  BranchesPanel,
} from "./setup/BranchesPanel";

import {
  CalculationPanel,
} from "./setup/CalculationPanel";

import {
  GroupsPanel,
} from "./setup/GroupsPanel";

import {
  PeriodPanel,
} from "./setup/PeriodPanel";

import {
  RatesPanel,
} from "./setup/RatesPanel";

import {
  ReasonsPanel,
} from "./setup/ReasonsPanel";

import {
  ServicePanel,
} from "./setup/ServicePanel";

import {
  TAX,
} from "./tax-permissions";

import {
  issueTab,
  SETUP_TABS,
  type SetupTab,
} from "./tax-logic";

import {
  useSetupStatus,
  useTaxBranches,
} from "./tax.queries";

import type {
  SetupIssue,
} from "./tax.types";

/*
 * ==========================================
 * TAX SETTINGS — /tax/setup
 * ==========================================
 *
 * TAX v2.1 §15: what's still missing on top
 * (GET /tax/setup-status — while anything red
 * is left, every sale is refused with
 * TAX_CONFIG_MISSING), then the steps in
 * order: groups → rates per country → how
 * tax is worked out (+ a group per channel)
 * → service charge → branches → tax period,
 * and the exemption reasons. Each issue jumps
 * to the tab that fixes it.
 *
 * Read: tax.config.view (head office).
 * Change: tax.config.configure (owner).
 */
const TAB_ICON: Record<SetupTab, ReactNode> = {
  groups: <Layers />,
  rates: <Percent />,
  calculation: <Calculator />,
  service: <HandPlatter />,
  branches: <Building2 />,
  period: <CalendarRange />,
  reasons: <ScrollText />,
};

function IssueText({
  issue,
}: {
  issue: SetupIssue;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const countryName =
    useCountryName();

  const branches =
    useTaxBranches();

  if (!issue.known) {
    return <>{issue.message ?? issue.code}</>;
  }

  return (
    <>
      {t(`setup.issues.${issue.code}`, {
        country: countryName(issue.countryCode),
        group: isolate(issue.groupCode ?? "—"),
        channel: issue.channel ? t(`channels.${issue.channel}`) : "—",
        branch: isolate((branches.data ?? []).find((branch) => branch.id === issue.branchId)?.name ?? "—"),
        codes: isolate(issue.codes.join(", ") || "—"),
        count: issue.count ?? 0,
      })}
    </>
  );
}

function SetupChecklist({
  onFix,
}: {
  onFix: (tab: SetupTab) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const status =
    useSetupStatus();

  if (status.isPending) {
    return <Skeleton className="h-24 w-full" />;
  }

  if (status.isError || !status.data) {
    return null;
  }

  const {
    ready,
    issues,
  } =
    status.data;

  const errors =
    issues.filter((issue) => issue.severity === "error").length;

  return (
    <section
      aria-label={t("setup.checklistTitle")}
      className={`rounded-card border p-4 ${ready ? "border-success/40 bg-success/5" : "border-danger/40 bg-danger/5"}`}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={`mt-0.5 [&>svg]:size-5 ${ready ? "text-success" : "text-danger"}`}
        >
          {ready ? <CircleCheck /> : <CircleAlert />}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold text-fg">{ready ? t("setup.ready") : t("setup.notReady", { count: errors })}</h2>
          <p className="type-caption text-fg-secondary">{ready ? t("setup.readyHint") : t("setup.notReadyHint")}</p>
        </div>
      </div>

      {issues.length > 0 && (
        <ul className="mt-3 space-y-1.5 ps-8">
          {issues.map((issue, index) => {
            const tab = issueTab(issue.code);

            return (
              <li
                key={`${issue.code}-${index}`}
                className="flex flex-wrap items-center gap-x-2 gap-y-1"
              >
                <span
                  aria-hidden="true"
                  className={issue.severity === "error" ? "text-danger" : "text-warning"}
                >
                  {issue.severity === "error" ? <CircleAlert className="size-4" /> : <TriangleAlert className="size-4" />}
                </span>
                <span className="sr-only">{t(`setup.severity.${issue.severity}`)}</span>
                <span className="min-w-0 flex-1 type-body-sm text-fg">
                  <IssueText issue={issue} />
                </span>
                {tab ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onFix(tab)}
                  >
                    {t("setup.fix", { step: t(`setup.tabs.${tab}`) })}
                  </Button>
                ) : (
                  <span className="type-caption text-fg-muted">{t("setup.fixInMenu")}</span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

export function TaxSetupPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/tax",
    );

  const canConfigure =
    useCan(TAX.configure);

  const [
    params,
    setParams,
  ] =
    useSearchParams();

  const asked =
    params.get("tab");

  const tab: SetupTab =
    SETUP_TABS.includes(asked as SetupTab) ? (asked as SetupTab) : "groups";

  const go =
    (next: SetupTab) =>
      setParams(
        (current) => {
          const nextParams = new URLSearchParams(current);

          nextParams.set("tab", next);

          return nextParams;
        },
        { replace: true },
      );

  const panels: Record<SetupTab, ReactNode> = {
    groups: <GroupsPanel canConfigure={canConfigure} />,
    rates: <RatesPanel canConfigure={canConfigure} />,
    calculation: <CalculationPanel canConfigure={canConfigure} />,
    service: <ServicePanel canConfigure={canConfigure} />,
    branches: <BranchesPanel canConfigure={canConfigure} />,
    period: <PeriodPanel canConfigure={canConfigure} />,
    reasons: <ReasonsPanel canConfigure={canConfigure} />,
  };

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("setup.title")}
        description={t("setup.description")}
      />

      <SetupChecklist onFix={go} />

      <Tabs
        dir={i18n.dir()}
        value={tab}
        onValueChange={(value) => go(value as SetupTab)}
      >
        <TabsList aria-label={t("setup.title")}>
          {SETUP_TABS.map((key, index) => (
            <TabsTrigger
              key={key}
              value={key}
              icon={TAB_ICON[key]}
            >
              {key === "reasons" ? t(`setup.tabs.${key}`) : `${index + 1}. ${t(`setup.tabs.${key}`)}`}
            </TabsTrigger>
          ))}
        </TabsList>
        {SETUP_TABS.map((key) => (
          <TabsContent
            key={key}
            value={key}
            className="pt-5"
          >
            {panels[key]}
          </TabsContent>
        ))}
      </Tabs>
    </section>
  );
}
