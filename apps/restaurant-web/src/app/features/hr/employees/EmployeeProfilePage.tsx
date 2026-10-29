import {
  useState,
} from "react";

import {
  Award,
  Banknote,
  BriefcaseBusiness,
  Building2,
  Cake,
  CalendarCheck,
  CalendarCheck2,
  CalendarClock,
  CalendarHeart,
  CalendarX2,
  FileSignature,
  FileSpreadsheet,
  FileText,
  Fingerprint,
  Flag,
  HandCoins,
  Hash,
  IdCard,
  Info,
  Landmark,
  Network,
  Pause,
  Pencil,
  Plane,
  Play,
  Scale,
  ScrollText,
  ShieldCheck,
  TrendingUp,
  UserRound,
  UserX,
  Wallet,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useCan,
} from "@onsetway/access-control";

import {
  countryName,
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  DescriptionItem,
  DescriptionList,
  InfoBanner,
  RowActionsMenu,
  StatTile,
  type RowActionItem,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  currencyDecimals,
  formatMoney,
} from "../../../lib/money";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  HR,
} from "../hr-permissions";

import {
  ADV,
  ATT,
  DISC,
  EmployeeStatementPanel,
  PAY,
  PERF,
} from "@onsetway/self-service";

import {
  EmployeeAttendanceTab,
} from "../../attendance/components/EmployeeAttendanceTab";

import {
  EmployeeLeavesPanel,
} from "../../attendance/leaves/components/EmployeeLeavesPanel";

import {
  EmployeeMonthlyPanel,
} from "../../attendance/monthly/components/EmployeeMonthlyPanel";

import {
  EmployeeDisciplinePanel,
} from "../discipline/components/EmployeeDisciplinePanel";

import {
  EmployeeReviewsPanel,
} from "../performance/components/EmployeeReviewsPanel";

import {
  EmployeeAdvancesPanel,
} from "../advances/components/EmployeeAdvancesPanel";

import {
  EndOfServicePanel,
} from "../payroll/components/EndOfServicePanel";

import {
  EmployeeContractsTab,
} from "../contracts/components/EmployeeContractsTab";

import {
  useDepartments,
} from "../departments/departments.queries";

import {
  EmployeeDocumentsTab,
} from "../documents/components/EmployeeDocumentsTab";

import {
  useAllPositions,
} from "../positions/positions.queries";

import {
  EmployeeFormSheet,
} from "./components/EmployeeFormSheet";

import {
  EmployeeUserCard,
} from "./components/EmployeeUserCard";

import {
  EmployeeStatusBadge,
} from "./components/EmployeeStatusBadge";

import {
  AttendanceMethodDialog,
  EmploymentStatusDialog,
} from "./components/EmployeeStatusDialogs";

import {
  formatIban,
} from "./employee-logic";

import {
  useEmployee,
} from "./employees.queries";

import type {
  Employee,
  EmploymentStatus,
} from "./employees.types";

/*
 * ==========================================
 * EMPLOYEE — /hr/employees/:employeeId
 * ==========================================
 *
 * GET /hr/employees/:id (hr.employee.view,
 * §5). 403 SCOPE_OUT_OF_BOUNDS (another
 * branch) and 404 read as "not found".
 *
 * Actions (hr.employee.update):
 * - Edit → the form (only what changed)
 * - Attendance method → quick dialog (§7)
 * - Status menu: On leave · Suspend · Back
 *   to work · End employment (last day,
 *   never before the hire date). A finished
 *   employee can be brought back (the server
 *   clears the last day).
 *
 * Tabs: Overview (key facts) · Personal ·
 * Pay & bank · Documents (hr.employee_document
 * .view) · Contracts (hr.contract.view) ·
 * Attendance log (att.summary.view).
 */
export function EmployeeProfilePage() {
  const {
    employeeId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const query =
    useEmployee(employeeId);

  const employee =
    query.data;

  const canUpdate =
    useCan(HR.employeeUpdate);

  const canViewDocuments =
    useCan(HR.documentView);

  const canViewContracts =
    useCan(HR.contractView);

  const canViewAttendance =
    useCan(ATT.summaryView);

  const canViewLeaves =
    useCan(ATT.leaveLedgerView);

  const canViewSheets =
    useCan(ATT.monthlySheetView);

  const canViewDiscipline =
    useCan(DISC.view);

  const canViewReviews =
    useCan(PERF.view);

  const canViewPayroll =
    useCan(PAY.view);

  const canViewAdvances =
    useCan(ADV.view);

  const [
    editing,
    setEditing,
  ] =
    useState(false);

  const [
    attendance,
    setAttendance,
  ] =
    useState(false);

  const [
    target,
    setTarget,
  ] =
    useState<EmploymentStatus | null>(
      null,
    );

  const error =
    query.isError
      ? toApiError(query.error)
      : null;

  const notFound =
    Boolean(error) &&
    (error?.code ===
      "EMPLOYEE_NOT_FOUND" ||
      error?.code ===
        "SCOPE_OUT_OF_BOUNDS" ||
      error?.status === 404 ||
      error?.status === 400);

  const statusActions =
    (current: EmploymentStatus): RowActionItem[] => {
      const items: RowActionItem[] = [];

      if (current !== "active") {
        items.push({
          id: "active",
          label: t("employees.actions.backToWork"),
          icon: <Play />,
          onSelect: () =>
            setTarget("active"),
        });
      }

      if (
        current !== "on_leave" &&
        current !== "terminated"
      ) {
        items.push({
          id: "on_leave",
          label: t("employees.actions.onLeave"),
          icon: <Plane />,
          onSelect: () =>
            setTarget("on_leave"),
        });
      }

      if (
        current !== "suspended" &&
        current !== "terminated"
      ) {
        items.push({
          id: "suspended",
          label: t("employees.actions.suspend"),
          icon: <Pause />,
          onSelect: () =>
            setTarget("suspended"),
        });
      }

      if (current !== "terminated") {
        items.push({
          id: "terminated",
          label: t("employees.actions.terminate"),
          icon: <UserX />,
          separatorBefore: true,
          destructive: true,
          onSelect: () =>
            setTarget("terminated"),
        });
      }

      return items;
    };

  return (
    <>
      <DetailPageTemplate
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !employee
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/hr/employees",
          label: t("employees.profile.back"),
        }}
        tabsLabel={t(
          "employees.profile.tabsLabel",
        )}
        header={{
          title:
            employee?.fullName ?? "",
          avatarName:
            employee?.fullName,
          avatarSrc:
            employee?.photoUrl ??
            undefined,
          subtitle: employee ? (
            <span
              dir="ltr"
              className="inline-flex items-center gap-1 font-mono"
            >
              <Hash
                aria-hidden="true"
                className="size-3.5"
              />
              {employee.code}
            </span>
          ) : undefined,
          badges: employee ? (
            <EmployeeStatusBadge
              status={employee.status}
            />
          ) : undefined,
          actions:
            employee &&
            canUpdate ? (
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  onClick={() =>
                    setEditing(true)
                  }
                >
                  <Pencil
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("employees.actions.edit")}
                </Button>
                <Button
                  variant="outline"
                  onClick={() =>
                    setAttendance(true)
                  }
                >
                  <Fingerprint
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("employees.actions.attendance")}
                </Button>
                <RowActionsMenu
                  dir={i18n.dir()}
                  label={t(
                    "employees.actions.statusFor",
                    {
                      name: employee.fullName,
                    },
                  )}
                  items={statusActions(
                    employee.status,
                  )}
                />
              </div>
            ) : undefined,
        }}
        notices={
          employee ? (
            <StatusNotice
              employee={employee}
            />
          ) : undefined
        }
        tabs={
          employee
            ? [
                {
                  value: "overview",
                  label: t(
                    "employees.profile.tabs.overview",
                  ),
                  icon: (
                    <Info
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Overview
                      employee={employee}
                    />
                  ),
                },
                {
                  value: "personal",
                  label: t(
                    "employees.profile.tabs.personal",
                  ),
                  icon: (
                    <UserRound
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Personal
                      employee={employee}
                    />
                  ),
                },
                {
                  value: "pay",
                  label: t(
                    "employees.profile.tabs.pay",
                  ),
                  icon: (
                    <Wallet
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Pay
                      employee={employee}
                    />
                  ),
                },
                ...(canViewDocuments
                  ? [
                      {
                        value: "documents",
                        label: t(
                          "employees.profile.tabs.documents",
                        ),
                        icon: (
                          <FileText
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeDocumentsTab
                            employee={employee}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewContracts
                  ? [
                      {
                        value: "contracts",
                        label: t(
                          "employees.profile.tabs.contracts",
                        ),
                        icon: (
                          <FileSignature
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeContractsTab
                            employee={employee}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewAttendance
                  ? [
                      {
                        value: "attendance",
                        label: t(
                          "employees.profile.tabs.attendance",
                        ),
                        icon: (
                          <CalendarCheck
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeAttendanceTab
                            employeeId={employee.id}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewLeaves
                  ? [
                      {
                        value: "leaves",
                        label: t(
                          "employees.profile.tabs.leaves",
                        ),
                        icon: (
                          <CalendarHeart
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeLeavesPanel
                            employeeId={employee.id}
                            employeeName={employee.fullName}
                            year={Number(new Date().getFullYear())}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewSheets
                  ? [
                      {
                        value: "monthly",
                        label: t(
                          "employees.profile.tabs.monthly",
                        ),
                        icon: (
                          <FileSpreadsheet
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeMonthlyPanel
                            employeeId={employee.id}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewDiscipline
                  ? [
                      {
                        value: "discipline",
                        label: t(
                          "employees.profile.tabs.discipline",
                        ),
                        icon: (
                          <Scale
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeDisciplinePanel
                            employeeId={employee.id}
                            employeeName={employee.fullName}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewAdvances
                  ? [
                      {
                        value: "advances",
                        label: t(
                          "employees.profile.tabs.advances",
                        ),
                        icon: (
                          <HandCoins
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeAdvancesPanel
                            employeeId={employee.id}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewReviews
                  ? [
                      {
                        value: "reviews",
                        label: t(
                          "employees.profile.tabs.reviews",
                        ),
                        icon: (
                          <TrendingUp
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeReviewsPanel
                            employeeId={employee.id}
                            employeeName={employee.fullName}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewPayroll
                  ? [
                      {
                        value: "statement",
                        label: t(
                          "employees.profile.tabs.statement",
                        ),
                        icon: (
                          <ScrollText
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EmployeeStatementPanel
                            employeeId={employee.id}
                          />
                        ),
                      },
                    ]
                  : []),
                ...(canViewPayroll
                  ? [
                      {
                        value: "endOfService",
                        label: t(
                          "employees.profile.tabs.endOfService",
                        ),
                        icon: (
                          <Award
                            aria-hidden="true"
                            className="size-4"
                          />
                        ),
                        content: (
                          <EndOfServicePanel
                            employeeId={employee.id}
                          />
                        ),
                      },
                    ]
                  : []),
              ]
            : []
        }
      />

      {employee &&
        editing && (
          <EmployeeFormSheet
            employee={employee}
            onOpenChange={setEditing}
          />
        )}

      {employee &&
        attendance && (
          <AttendanceMethodDialog
            employee={employee}
            onOpenChange={setAttendance}
          />
        )}

      {employee &&
        target && (
          <EmploymentStatusDialog
            key={target}
            employee={employee}
            target={target}
            onOpenChange={(open) => {
              if (!open) {
                setTarget(null);
              }
            }}
          />
        )}
    </>
  );
}

/*
 * On leave / suspended / ended: one line
 * that says so under the header.
 */
function StatusNotice({
  employee,
}: {
  employee: Employee;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  if (employee.status === "terminated") {
    return (
      <InfoBanner
        tone="neutral"
        icon={<CalendarX2 />}
        title={t("employees.profile.terminatedTitle", {
          date: formatDay(
            employee.terminationDate,
            locale,
          ),
        })}
        description={t(
          "employees.profile.terminatedDescription",
        )}
      />
    );
  }

  if (employee.status === "suspended") {
    return (
      <InfoBanner
        tone="warning"
        icon={<Pause />}
        title={t("employees.profile.suspendedTitle")}
      />
    );
  }

  if (employee.status === "on_leave") {
    return (
      <InfoBanner
        tone="info"
        icon={<Plane />}
        title={t("employees.profile.onLeaveTitle")}
      />
    );
  }

  return null;
}

function useEmployeeView(employee: Employee) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/hr",
    );

  const {
    branches,
  } =
    useBranchContext();

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const branch =
    branches.find(
      (row) =>
        row.id ===
        employee.branchId,
    );

  const currency =
    employee.currencyCode ??
    branch?.currencyCode ??
    null;

  return {
    t,
    locale,
    branchName:
      branch?.name ??
      t("employees.unknownBranch"),
    currency,
    salary: `${formatMoney(
      employee.baseSalary,
      locale,
      currencyDecimals(currency),
    )} ${currency ?? ""}`.trim(),
  };
}

function Overview({
  employee,
}: {
  employee: Employee;
}) {
  const view =
    useEmployeeView(employee);

  const {
    t,
  } = view;

  const canViewPositions =
    useCan(HR.positionView);

  const canViewDepartments =
    useCan(HR.departmentView);

  const positions =
    useAllPositions(
      canViewPositions &&
        Boolean(employee.positionId),
    );

  const departments =
    useDepartments(
      null,
      canViewDepartments &&
        Boolean(employee.positionId),
    );

  const position =
    positions.data?.find(
      (entry) =>
        entry.id ===
        employee.positionId,
    ) ?? null;

  const department =
    position?.departmentId
      ? (departments.data?.find(
          (entry) =>
            entry.id ===
            position.departmentId,
        ) ?? null)
      : null;

  return (
    <div className="space-y-5">
      <EmployeeUserCard
        employee={employee}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          icon={<Building2 />}
          label={t("employees.fields.branch")}
          value={view.branchName}
        />
        <StatTile
          icon={<CalendarCheck2 />}
          label={t("employees.fields.hireDate")}
          value={formatDay(
            employee.hireDate,
            view.locale,
          )}
        />
        <StatTile
          icon={<Fingerprint />}
          label={t("employees.fields.attendanceMethod")}
          value={t(
            `employees.attendance.${employee.attendanceMethod ?? "none"}`,
          )}
        />
        <StatTile
          icon={<Banknote />}
          label={t("employees.fields.baseSalary")}
          value={view.salary}
        />
      </div>

      <DescriptionList
        layout="rows"
        icon={<BriefcaseBusiness />}
        title={t("employees.profile.work.title")}
        description={t(
          "employees.profile.work.description",
        )}
      >
        <DescriptionItem
          icon={<Hash />}
          label={t("employees.fields.code")}
          value={employee.code}
          dir="ltr"
        />
        <DescriptionItem
          icon={<BriefcaseBusiness />}
          label={t("employees.fields.position")}
          value={
            position ? (
              <span className="inline-flex flex-wrap items-center gap-2">
                {position.title}
                {!position.active && (
                  <Badge variant="neutral">
                    {t("positions.stopped")}
                  </Badge>
                )}
              </span>
            ) : (
              t("employees.profile.positionNone")
            )
          }
        />
        {department && (
          <DescriptionItem
            icon={<Network />}
            label={t("employees.fields.department")}
            value={department.name}
          />
        )}
        <DescriptionItem
          icon={<CalendarCheck2 />}
          label={t("employees.fields.hireDate")}
          value={formatDay(
            employee.hireDate,
            view.locale,
            {
              dateStyle: "full",
            },
          )}
        />
        {employee.terminationDate && (
          <DescriptionItem
            icon={<CalendarX2 />}
            label={t("employees.fields.terminationDate")}
            value={formatDay(
              employee.terminationDate,
              view.locale,
              {
                dateStyle: "full",
              },
            )}
          />
        )}
        <DescriptionItem
          icon={<CalendarClock />}
          label={t("employees.fields.createdAt")}
          value={formatDateTime(
            employee.createdAt,
            view.locale,
          )}
        />
      </DescriptionList>
    </div>
  );
}

function Personal({
  employee,
}: {
  employee: Employee;
}) {
  const view =
    useEmployeeView(employee);

  const {
    t,
  } = view;

  return (
    <DescriptionList
      layout="rows"
      icon={<UserRound />}
      title={t("employees.profile.personal.title")}
      description={t(
        "employees.profile.personal.description",
      )}
    >
      <DescriptionItem
        icon={<UserRound />}
        label={t("employees.fields.fullName")}
        value={employee.fullName}
      />
      <DescriptionItem
        icon={<IdCard />}
        label={t("employees.fields.nationalId")}
        value={employee.nationalId}
        dir="ltr"
      />
      <DescriptionItem
        icon={<Cake />}
        label={t("employees.fields.dateOfBirth")}
        value={formatDay(
          employee.dateOfBirth,
          view.locale,
        )}
      />
      <DescriptionItem
        icon={<UserRound />}
        label={t("employees.fields.gender")}
        value={
          employee.gender
            ? t(
                `employees.gender.${employee.gender}`,
                {
                  defaultValue:
                    employee.gender,
                },
              )
            : "—"
        }
      />
      <DescriptionItem
        icon={<Flag />}
        label={t("employees.fields.nationality")}
        value={
          employee.nationality
            ? employee.nationality.length === 2
              ? countryName(
                  employee.nationality,
                  view.locale,
                )
              : employee.nationality
            : "—"
        }
      />
    </DescriptionList>
  );
}

function Pay({
  employee,
}: {
  employee: Employee;
}) {
  const view =
    useEmployeeView(employee);

  const {
    t,
  } = view;

  const canViewContracts =
    useCan(HR.contractView);

  return (
    <div className="space-y-4">
      {canViewContracts && (
        <InfoBanner
          tone="neutral"
          icon={<FileSignature />}
          title={t("employees.profile.pay.fromContract")}
          action={
            <Link
              to="?tab=contracts"
              className="type-body-sm font-semibold text-brand-primary hover:underline"
            >
              {t("employees.profile.pay.openContracts")}
            </Link>
          }
        />
      )}

      <DescriptionList
      layout="rows"
      icon={<Wallet />}
      title={t("employees.profile.pay.title")}
      description={t(
        "employees.profile.pay.description",
      )}
    >
      <DescriptionItem
        icon={<Banknote />}
        label={t("employees.fields.baseSalary")}
        value={view.salary}
      />
      <DescriptionItem
        icon={<ShieldCheck />}
        label={t("employees.fields.socialSecurity")}
        value={
          employee.socialSecurity
            ? t("employees.profile.yes")
            : t("employees.profile.no")
        }
      />
      <DescriptionItem
        icon={<Landmark />}
        label={t("employees.fields.bankName")}
        value={
          employee.bankName ?? "—"
        }
      />
      <DescriptionItem
        icon={<Hash />}
        label={t("employees.fields.iban")}
        value={formatIban(
          employee.bankIban,
        )}
        dir="ltr"
      />
      </DescriptionList>
    </div>
  );
}
