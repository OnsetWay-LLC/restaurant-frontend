import {
  BookOpen,
  FileText,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  useHeadOfficeCan,
} from "../../../../lib/use-head-office-can";

import {
  ACC,
} from "../../../accounting/accounting-permissions";

import {
  INV,
} from "../../inventory-permissions";

import {
  directionOf,
  splitMovementReason,
  voucherSearchPath,
} from "../stock-logic";

import type {
  JournalEntryRef,
  Movement,
  MovementType,
} from "../stock.types";

const LINK =
  "rounded-sm font-mono font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring";

/*
 * ==========================================
 * THE VOUCHER + ENTRY A MOVEMENT MADE
 * ==========================================
 *
 * 2026-11-19: an issue / waste / adjustment /
 * opening receipt makes a POSTED voucher by
 * itself (its number starts the note — see
 * splitMovementReason) and a journal entry.
 * Both show by their numbers (never ids): a
 * link when people may open them, plain text
 * otherwise. Nothing → nothing.
 */
export function MovementDocLinks({
  voucherNumber,
  journalEntry,
  type,
  qtySigned,
  className,
}: {
  voucherNumber: string | null;
  journalEntry: JournalEntryRef | null;
  type: MovementType;
  qtySigned?: string;
  className?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const canViewVouchers =
    useCan(INV.voucherView);

  const canViewEntries =
    useHeadOfficeCan(ACC.entryView);

  if (!voucherNumber && !journalEntry) {
    return null;
  }

  return (
    <span
      className={`flex flex-wrap items-center gap-x-3 gap-y-1 type-caption text-fg-secondary ${className ?? ""}`}
    >
      {voucherNumber && (
        <span className="inline-flex items-center gap-1">
          <FileText
            aria-hidden="true"
            className="size-3.5 shrink-0 text-brand-primary"
          />
          {t("movements.docs.voucher")}
          {canViewVouchers ? (
            <Link
              to={voucherSearchPath(
                voucherNumber,
                directionOf(type, qtySigned),
              )}
              dir="ltr"
              className={LINK}
            >
              {voucherNumber}
            </Link>
          ) : (
            <bdi
              dir="ltr"
              className="font-mono font-semibold text-fg"
            >
              {voucherNumber}
            </bdi>
          )}
        </span>
      )}

      {journalEntry && (
        <span className="inline-flex items-center gap-1">
          <BookOpen
            aria-hidden="true"
            className="size-3.5 shrink-0 text-brand-primary"
          />
          {t("movements.docs.entry")}
          {canViewEntries ? (
            <Link
              to={`/accounting/journal-entries/${journalEntry.id}`}
              dir="ltr"
              className={LINK}
            >
              {journalEntry.entryNumber}
            </Link>
          ) : (
            <bdi
              dir="ltr"
              className="font-mono font-semibold text-fg"
            >
              {journalEntry.entryNumber}
            </bdi>
          )}
        </span>
      )}
    </span>
  );
}

/*
 * A movement's note under its type: the
 * voucher number split off as a link, the
 * rest as the note, then the entry.
 */
export function MovementNoteAndDocs({
  movement,
  noteClassName = "max-w-48 truncate",
}: {
  movement: Pick<Movement, "reason" | "journalEntry" | "type" | "qtySigned">;
  noteClassName?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    voucherNumber,
    note,
  } =
    splitMovementReason(
      movement.reason,
    );

  return (
    <>
      {note && (
        <span className={`${noteClassName} type-caption italic text-fg-muted`}>
          {t("movements.reasonLine", {
            reason: note,
          })}
        </span>
      )}
      <MovementDocLinks
        voucherNumber={voucherNumber}
        journalEntry={movement.journalEntry}
        type={movement.type}
        qtySigned={movement.qtySigned}
      />
    </>
  );
}
