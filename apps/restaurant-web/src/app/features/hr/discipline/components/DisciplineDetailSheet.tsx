import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  Timeline,
} from "@onsetway/ui";

import {
  DisciplineCard,
  useDiscipline,
  type Discipline,
} from "@onsetway/self-service";

/*
 * ==========================================
 * ONE PENALTY / INCENTIVE
 * ==========================================
 *
 * GET /hr/disciplinary-actions/:id
 * (hr.disciplinary_action.view): the record
 * and its path — recorded, then HR's decision
 * (or withdrawn), with the dates.
 */
export function DisciplineDetailSheet({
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
      "restaurant/discipline",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const query =
    useDiscipline(id);

  const row =
    query.data;

  const when = (iso: string | null) =>
    iso
      ? new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" }).format(new Date(iso))
      : "—";

  const decision = (value: Discipline) =>
    value.status === "approved"
      ? { title: t("detail.approved"), tone: "success" as const }
      : value.status === "rejected"
        ? { title: t("detail.rejected"), tone: "danger" as const }
        : value.status === "cancelled"
          ? { title: t("detail.cancelled"), tone: "neutral" as const }
          : { title: t("detail.waiting"), tone: "warning" as const };

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={row ? row.employeeName : t("detail.title")}
        description={row?.employeeCode}
        closeLabel={t("detail.close")}
      >
        <SheetBody className="space-y-5">
          {!row ? (
            <Skeleton className="h-48 w-full" />
          ) : (
            <>
              <ul>
                <DisciplineCard row={row} />
              </ul>
              <section className="space-y-3">
                <h3 className="type-label text-fg">{t("detail.path")}</h3>
                <Timeline
                  items={[
                    {
                      key: "recorded",
                      time: when(row.createdAt),
                      title: t(row.source === "lateness_policy" ? "detail.recordedByPolicy" : "detail.recorded"),
                      tone: "info",
                    },
                    {
                      key: "decision",
                      time: when(row.decidedAt),
                      ...decision(row),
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
