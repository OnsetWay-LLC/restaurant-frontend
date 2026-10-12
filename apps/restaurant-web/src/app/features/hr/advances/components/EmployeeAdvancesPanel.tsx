import {
  useState,
} from "react";

import {
  HandCoins,
  Plus,
} from "lucide-react";

import {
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
  Button,
  EmptyState,
  ErrorState,
  Skeleton,
  StatTile,
} from "@onsetway/ui";

import {
  ADV,
  AdvanceCard,
  formatAdvanceAmount,
  RequestAdvanceSheet,
  useAdvances,
} from "@onsetway/self-service";

import {
  useAdvanceDecisions,
} from "./use-advance-decisions";

const LIMIT = 50;

/*
 * ==========================================
 * ONE EMPLOYEE'S ADVANCES
 * ==========================================
 *
 * The employee file's tab: GET /employee-
 * advances/requests?employee_id — what they
 * still owe across paid-out advances, every
 * advance with its buttons, and "Ask on
 * their behalf" (manager / HR).
 */
export function EmployeeAdvancesPanel({
  employeeId,
}: {
  employeeId: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/advances",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const navigate =
    useNavigate();

  const canAsk =
    useCan(ADV.create);

  const canManagerApprove =
    useCan(ADV.managerApprove);

  const canHrApprove =
    useCan(ADV.hrApprove);

  const canBehalf =
    canAsk && (canManagerApprove || canHrApprove);

  const query =
    useAdvances({ employeeId, page: 1, limit: LIMIT });

  const decisions =
    useAdvanceDecisions();

  const [
    asking,
    setAsking,
  ] =
    useState(false);

  const rows =
    query.data?.items ?? [];

  const owed =
    rows.filter((advance) => advance.status === "disbursed").reduce((sum, advance) => sum + advance.remaining, 0);

  const settled =
    rows.filter((advance) => advance.status === "settled").length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-body-sm text-fg-secondary">{t("profile.description")}</p>
        {canBehalf && (
          <Button
            size="sm"
            onClick={() => setAsking(true)}
          >
            <Plus
              aria-hidden="true"
              className="size-4"
            />
            {t("list.behalf")}
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <StatTile
          tone={owed > 0 ? "warning" : "neutral"}
          icon={<HandCoins />}
          label={t("profile.owed")}
          value={owed > 0 ? formatAdvanceAmount(owed, locale) : "—"}
        />
        <StatTile
          tone="success"
          icon={<HandCoins />}
          label={t("profile.settled")}
          value={String(settled)}
        />
      </div>

      {query.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("profile.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("profile.retry")}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={
            <HandCoins
              aria-hidden="true"
              className="size-6"
            />
          }
          title={t("profile.empty")}
        />
      ) : (
        <ul className="grid gap-3 lg:grid-cols-2">
          {rows.map((advance) => (
            <AdvanceCard
              key={advance.id}
              advance={advance}
              onOpen={() => navigate(`/hr/advances/${advance.id}`)}
              actions={decisions.actionsFor(advance)}
            />
          ))}
        </ul>
      )}

      {decisions.dialogs}

      {asking && (
        <RequestAdvanceSheet
          presetEmployeeId={employeeId}
          onOpenChange={setAsking}
        />
      )}
    </div>
  );
}
