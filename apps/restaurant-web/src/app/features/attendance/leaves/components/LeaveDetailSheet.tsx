import {
  CalendarX,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  EmptyState,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Timeline,
} from "@onsetway/ui";

import {
  LeaveRequestCard,
  useLeaveRequest,
} from "@onsetway/self-service";

/*
 * ==========================================
 * ONE LEAVE REQUEST
 * ==========================================
 *
 * GET /attendance/leave-requests/:id
 * (att.leave_ledger.view): the request and its
 * path — sent, HR decision, manager decision —
 * with the dates. One that is gone (or no
 * longer yours to see — a link from an old
 * notification) says so instead of loading
 * forever.
 */
export function LeaveDetailSheet({
  id,
  onOpenChange,
}: {
  id: string;
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/leaves",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const query =
    useLeaveRequest(id);

  const row =
    query.data;

  const when = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
      : "—";

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={row ? row.employeeName : t("detail.title")}
        description={row?.employeeCode}
        closeLabel={t("ledger.close")}
      >
        <SheetBody className="space-y-5">
          {query.isError ? (
            <EmptyState
              icon={<CalendarX className="size-6" />}
              title={t("detail.missingTitle")}
              description={t("detail.missingHint")}
            />
          ) : !row ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <>
              <ul>
                <LeaveRequestCard row={row} />
              </ul>
              <section className="space-y-3">
                <h3 className="type-label text-fg">{t("detail.path")}</h3>
                <Timeline
                  items={[
                    {
                      key: "hr",
                      time: when(row.hrDecidedAt),
                      title: t("detail.hr"),
                      tone: row.hrDecidedAt ? (row.status === "rejected" && !row.managerDecidedAt ? "danger" : "success") : "neutral",
                    },
                    {
                      key: "manager",
                      time: when(row.managerDecidedAt),
                      title: t("detail.manager"),
                      tone: row.managerDecidedAt ? (row.status === "rejected" ? "danger" : "success") : "neutral",
                    },
                  ]}
                />
              </section>
            </>
          )}
        </SheetBody>
      </SheetContent>
    </Sheet>
  );
}
