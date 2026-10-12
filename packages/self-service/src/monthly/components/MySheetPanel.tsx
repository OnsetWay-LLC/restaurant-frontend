import type {
  ReactNode,
} from "react";

import {
  CalendarCheck2,
  CalendarClock,
  CalendarHeart,
  ClipboardList,
  FileSpreadsheet,
  Hourglass,
  Lock,
  Timer,
  TriangleAlert,
  UserCheck,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  EmptyState,
  ErrorState,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  Skeleton,
  StatusBadge,
} from "@onsetway/ui";

import {
  formatMonth,
} from "@onsetway/app-kit";

import {
  DaySummaryRow,
} from "../../attendance/components/DaySummaryRow";

import {
  myPendingItems,
  type BlockerKey,
} from "../monthly-logic";

import {
  useMySheet,
} from "../monthly.queries";

import type {
  SheetStatus,
} from "../monthly.types";

import {
  AttendanceBar,
  SheetStats,
} from "./sheet-ui";

const PENDING_ICON: Record<BlockerKey, ReactNode> = {
  corrections: <ClipboardList />,
  overtime: <Timer />,
  leaves: <CalendarHeart />,
  shortLeaves: <CalendarClock />,
  incomplete: <TriangleAlert />,
};

const STAGE: Record<SheetStatus, { tone: "pending" | "info" | "success"; banner: "info" | "success"; icon: ReactNode }> = {
  draft: { tone: "pending", banner: "info", icon: <Hourglass /> },
  manager_approved: { tone: "info", banner: "info", icon: <UserCheck /> },
  approved: { tone: "success", banner: "success", icon: <Lock /> },
};

/*
 * ==========================================
 * MY MONTHLY SHEET («My account» › My attendance)
 * ==========================================
 *
 * GET /attendance/me/monthly-sheets?period=
 * (att.check_in.create — any linked
 * employee): my month as HR sees it.
 *
 * - Pick a month (last month by default)
 * - Where it stands: preliminary → approved
 *   by my manager → final (locked; payroll
 *   uses it)
 * - Days worked of days scheduled, every
 *   figure of the month
 * - What's still open (requests waiting, days
 *   missing a punch): the figures can still
 *   change. A missing punch → ask for a
 *   correction from here
 * - The days, one row each
 * - null: HR hasn't made that month's sheet
 *   yet
 *
 * Read-only: the employee approves nothing.
 */
export function MySheetPanel({
  period,
  maxPeriod,
  onPeriodChange,
  onAskCorrection,
  onOpenCorrections,
}: {
  /*
   * "YYYY-MM"
   */
  period: string;
  maxPeriod: string;
  onPeriodChange: (period: string) => void;
  onAskCorrection?: () => void;
  onOpenCorrections?: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const query =
    useMySheet(period);

  const sheet =
    query.data;

  const month =
    formatMonth(`${period}-01`, locale);

  const pending =
    sheet ? myPendingItems(sheet) : [];

  const days =
    [...(sheet?.days ?? [])].sort((a, b) => a.workDate.localeCompare(b.workDate));

  return (
    <div className="space-y-4">
      <div className="w-full sm:w-56">
        <FormField
          id="my-sheet-period"
          label={t("list.period")}
        >
          <Input
            id="my-sheet-period"
            type="month"
            max={maxPeriod}
            value={period}
            onChange={(event) => {
              if (event.target.value) onPeriodChange(event.target.value);
            }}
          />
        </FormField>
      </div>

      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <ErrorState
          title={t("profile.error")}
          onRetry={() => {
            void query.refetch();
          }}
          retryLabel={t("profile.retry")}
        />
      ) : !sheet ? (
        <div className="rounded-card border border-border bg-surface shadow-xs dark:shadow-none">
          <EmptyState
            icon={
              <FileSpreadsheet
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("mine.empty", { month })}
            description={t("mine.emptyHint")}
          />
        </div>
      ) : (
        <>
          <SectionCard
            title={
              <span className="inline-flex flex-wrap items-center gap-2">
                {t("mine.title", { month })}
                <StatusBadge status={STAGE[sheet.status].tone}>
                  {t(`mine.status.${sheet.status}`)}
                </StatusBadge>
              </span>
            }
            icon={<FileSpreadsheet />}
          >
            <div className="space-y-5">
              <InfoBanner
                tone={STAGE[sheet.status].banner}
                icon={STAGE[sheet.status].icon}
                title={t(`mine.stage.${sheet.status}`)}
                description={t(`mine.stageHint.${sheet.status}`)}
              />
              <AttendanceBar sheet={sheet} />
              <SheetStats sheet={sheet} />
            </div>
          </SectionCard>

          {pending.length > 0 && (
            <SectionCard
              title={t("mine.pendingTitle")}
              icon={<TriangleAlert />}
            >
              <p className="mb-3 type-body-sm text-fg-secondary">{t("mine.pendingHint")}</p>
              <ul className="space-y-2">
                {pending.map((item) => (
                  <li
                    key={item.key}
                    className="flex flex-wrap items-center gap-3 rounded-2xl border border-warning/30 bg-warning/5 px-3.5 py-3"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-warning/15 text-warning [&>svg]:size-4"
                    >
                      {PENDING_ICON[item.key]}
                    </span>
                    <span className="min-w-0 flex-1 type-body-sm font-semibold text-fg">
                      {t(`blockers.${item.key}`, { count: item.count })}
                    </span>
                    {item.key === "incomplete" && onAskCorrection && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={onAskCorrection}
                      >
                        {t("mine.askCorrection")}
                      </Button>
                    )}
                    {item.key === "corrections" && onOpenCorrections && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={onOpenCorrections}
                      >
                        {t("mine.seeCorrections")}
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </SectionCard>
          )}

          <SectionCard
            title={t("detail.tabs.days")}
            icon={<CalendarCheck2 />}
            bodyClassName="px-0 pb-1"
          >
            {days.length === 0 ? (
              <p className="px-5 pb-4 type-body-sm text-fg-muted">{t("detail.noDays")}</p>
            ) : (
              <ul className="divide-y divide-table-divider">
                {days.map((row) => (
                  <DaySummaryRow
                    key={row.key}
                    row={row}
                    locale={locale}
                  />
                ))}
              </ul>
            )}
          </SectionCard>
        </>
      )}
    </div>
  );
}
