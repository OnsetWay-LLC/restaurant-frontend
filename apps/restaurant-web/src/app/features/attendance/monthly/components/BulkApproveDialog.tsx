import {
  useState,
} from "react";

import {
  CircleCheck,
  Lock,
  TriangleAlert,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useQueryClient,
} from "@tanstack/react-query";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  ConfirmDialog,
  InfoBanner,
  Sheet,
  SheetBody,
  SheetContent,
} from "@onsetway/ui";

import {
  decideSheet,
  sheetKeys,
  type MonthlySheet,
} from "@onsetway/self-service";

import {
  mapServerError,
} from "../../../../lib/server-errors";

import {
  monthName,
} from "./month-name";

interface Failure {
  sheet: MonthlySheet;
  message: string;
}

/*
 * ==========================================
 * APPROVE MANY SHEETS AT ONCE
 * ==========================================
 *
 * No bulk endpoint: each sheet is approved in
 * turn (…/manager-approve or …/hr-approve),
 * one failing doesn't stop the others. Then a
 * result: how many went through, and each one
 * that didn't with the reason and a link to
 * fix it.
 */
export function BulkApproveDialog({
  sheets,
  stage,
  onOpenChange,
}: {
  sheets: MonthlySheet[];
  stage: "manager" | "hr";
  onOpenChange: (open: boolean) => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/monthly-sheets",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const client =
    useQueryClient();

  const [
    result,
    setResult,
  ] =
    useState<{ done: number; failed: Failure[] } | null>(null);

  const month =
    sheets[0] ? monthName(sheets[0].period) : "";

  if (result) {
    return (
      <Sheet
        open
        onOpenChange={onOpenChange}
      >
        <SheetContent
          size="md"
          title={t("bulk.resultTitle")}
          description={month}
          closeLabel={t("bulk.close")}
        >
          <SheetBody className="space-y-4">
            {result.done > 0 && (
              <InfoBanner
                tone="success"
                icon={<CircleCheck />}
                title={t(stage === "hr" ? "bulk.hrDone" : "bulk.managerDone", { count: result.done })}
              />
            )}
            {result.failed.length > 0 && (
              <>
                <InfoBanner
                  tone="warning"
                  icon={<TriangleAlert />}
                  title={t("bulk.failed", { count: result.failed.length })}
                  description={t("bulk.failedHint")}
                />
                <ul className="divide-y divide-table-divider rounded-card border border-border">
                  {result.failed.map((failure) => (
                    <li
                      key={failure.sheet.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-fg">
                          <bdi>{failure.sheet.employeeName}</bdi>
                        </p>
                        <p className="type-caption text-danger">{failure.message}</p>
                      </div>
                      <Link
                        to={`/attendance/monthly-sheets/${failure.sheet.id}`}
                        className="type-body-sm font-semibold text-brand-primary hover:underline"
                      >
                        {t("bulk.open")}
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(stage === "hr" ? "bulk.hrTitle" : "bulk.managerTitle", { count: sheets.length, month })}
      description={t(stage === "hr" ? "bulk.hrDescription" : "bulk.managerDescription")}
      cancelLabel={t("decide.cancel")}
      confirmLabel={t(stage === "hr" ? "bulk.hrConfirm" : "bulk.managerConfirm", { count: sheets.length })}
      confirmVariant="primary"
      onConfirm={async () => {
        let done = 0;
        const failed: Failure[] = [];

        for (const sheet of sheets) {
          try {
            await decideSheet({ id: sheet.id, action: stage });
            done += 1;
          } catch (error) {
            const mapped = mapServerError(error);

            failed.push({
              sheet,
              message: tErrors(mapped.alert?.messageKey ?? mapped.field?.messageKey ?? "server.GENERIC", mapped.alert?.values),
            });
          }
        }

        await client.invalidateQueries({ queryKey: sheetKeys.all });
        setResult({ done, failed });

        /*
         * Stop the dialog from closing itself:
         * the result takes its place.
         */
        throw new ResultShown();
      }}
      onConfirmError={() => undefined}
    >
      {stage === "hr" && (
        <InfoBanner
          tone="warning"
          icon={<Lock />}
          title={t("decide.lockTitle")}
          description={t("decide.lockDescription")}
        />
      )}
    </ConfirmDialog>
  );
}

class ResultShown extends Error {}
