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
  MyAttendanceSection,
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

/*
 * ==========================================
 * «MY ACCOUNT» — SECTIONS
 * ==========================================
 *
 * Each section: a one-line description under
 * the top bar's title, then its content (the
 * same self-service screens as before, now
 * full width). Employee sections wait for
 * GET /attendance/me/today; the layout sends
 * non-employees back to Home.
 */
function Intro({
  section,
  children,
}: {
  section: string;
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
      <p className="type-body text-fg-secondary">
        {t(`sections.${section}.description`)}
      </p>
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
 * swaps). Advances, payslips and reviews join
 * here in the next phases.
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
      <div className="max-w-4xl">
        <SecurityContent />
      </div>
    </Intro>
  );
}
