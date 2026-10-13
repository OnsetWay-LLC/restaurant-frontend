import type {
  ReactNode,
} from "react";

import {
  Inbox,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ATT,
  MyAdvancesPanel,
  MyPayslipsPanel,
  MyAttendanceSection,
  MyDisciplinePanel,
  MyLeavesPanel,
  MyScheduleSection,
  MySwapsSection,
  SELF_SERVICE_HR,
} from "@onsetway/self-service";

import {
  InfoBanner,
  Skeleton,
} from "@onsetway/ui";

import {
  useAccount,
} from "../account-context";

import {
  SecurityContent,
} from "../SecuritySection";

import {
  SECTION_ICON,
} from "../account-icons";

import type {
  AccountSectionKey,
} from "../account-sections";

/*
 * ==========================================
 * «MY ACCOUNT» — SECTIONS
 * ==========================================
 *
 * Each section: its title and a one-line
 * description, then its content (the
 * same self-service screens as before, now
 * full width). Employee sections wait for
 * GET /attendance/me/today; the layout sends
 * non-employees back to Home.
 */
function Intro({
  section,
  children,
}: {
  section: AccountSectionKey;
  children: ReactNode;
}) {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-brand-soft text-brand-primary ring-1 ring-brand-primary/15 [&>svg]:size-6"
        >
          {SECTION_ICON[section]}
        </span>
        <div className="min-w-0 space-y-0.5">
          <h1 className="type-page-title font-bold text-fg">
            {t(`sections.${section}.title`)}
          </h1>
          <p className="type-body text-fg-secondary">
            {t(`sections.${section}.description`)}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}

function EmployeeOnly({
  children,
}: {
  children: (me: NonNullable<ReturnType<typeof useAccount>["me"]>) => ReactNode;
}) {
  const {
    me,
  } =
    useAccount();

  if (!me) {
    return (
      <Skeleton className="h-64 w-full rounded-[1.25rem]" />
    );
  }

  return children(me);
}

export function ScheduleSection() {
  return (
    <Intro section="schedule">
      <EmployeeOnly>
        {(me) => <MyScheduleSection today={me} />}
      </EmployeeOnly>
    </Intro>
  );
}

export function AttendanceSection() {
  return (
    <Intro section="attendance">
      <EmployeeOnly>
        {(me) => <MyAttendanceSection today={me} />}
      </EmployeeOnly>
    </Intro>
  );
}

/*
 * Every request in one place: my leave
 * balance, ask for a leave / short leave, and
 * the lists (leaves · short leaves · shift
 * swaps · my penalties & incentives).
 * Advances, payslips and reviews join here in
 * the next phases.
 */
export function RequestsSection() {
  const {
    t,
  } =
    useTranslation(
      "platform/account",
    );

  const canSwap =
    useCan(SELF_SERVICE_HR.swapCreate);

  /*
   * GET /hr/me/disciplinary-actions needs the
   * punch permission (every working employee).
   */
  const canPunch =
    useCan(ATT.checkInCreate);

  return (
    <Intro section="requests">
      <EmployeeOnly>
        {(me) => (
          <div className="space-y-5">
            <MyLeavesPanel
              swaps={
                canSwap ? (
                  <MySwapsSection myEmployeeId={me.employee.id} />
                ) : undefined
              }
              discipline={
                canPunch ? <MyDisciplinePanel /> : undefined
              }
            />
            <InfoBanner
              tone="neutral"
              icon={<Inbox />}
              title={t("requests.soon.title")}
              description={t("requests.soon.description")}
            />
          </div>
        )}
      </EmployeeOnly>
    </Intro>
  );
}

export function SecuritySection() {
  return (
    <Intro section="security">
      <SecurityContent />
    </Intro>
  );
}

/*
 * My advances: ask for one (when none is
 * open), follow it, see the installments,
 * withdraw while it waits.
 */
export function AdvancesSection() {
  return (
    <Intro section="advances">
      <EmployeeOnly>
        {() => <MyAdvancesPanel />}
      </EmployeeOnly>
    </Intro>
  );
}

/*
 * My payslips: one card per approved month,
 * each opening the whole payslip
 * (GET /hr/me/payslips).
 */
export function PayslipsSection() {
  return (
    <Intro section="payslips">
      <EmployeeOnly>
        {() => <MyPayslipsPanel />}
      </EmployeeOnly>
    </Intro>
  );
}
