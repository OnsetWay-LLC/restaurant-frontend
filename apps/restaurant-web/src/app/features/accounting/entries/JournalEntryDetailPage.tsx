import {
  useState,
} from "react";

import {
  ArrowUpRight,
  BadgeCheck,
  Boxes,
  CalendarDays,
  CircleX,
  FilePen,
  History,
  ListOrdered,
  MessageSquareWarning,
  Pencil,
  Send,
  ShieldAlert,
  Tags,
  Trash2,
  Undo2,
  Users,
  Wallet,
  Layers,
  Lock,
  Workflow,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  useAccessProfile,
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  buttonVariants,
  InfoBanner,
} from "@onsetway/ui";

import {
  formatDay,
} from "../../../lib/calendar-day";

import {
  DetailPageTemplate,
} from "../../../templates/DetailPageTemplate";

import {
  entryActions,
  isCashVarianceEntry,
} from "../accounting-logic";

import {
  ACC,
} from "../accounting-permissions";

import {
  useAccountingSettings,
  useEntry,
} from "../accounting.queries";

import type {
  JournalEntry,
} from "../accounting.types";

import {
  Amount,
  EntryStatusBadge,
  EntryTypeBadge,
} from "../components/accounting-ui";

import {
  EntryActionDialog,
  type EntryDialog,
} from "./EntryActionDialogs";

import {
  JournalEntryFormSheet,
} from "./JournalEntryFormSheet";

import {
  FxEntryBadges,
  FxLineNote,
} from "../fx/fx-ui";

import {
  CostCenterTagsSheet,
} from "../cost-centers/CostCenterTagsSheet";

import {
  entryTagLines,
} from "../cost-centers/cost-centers.logic";

import {
  N7,
} from "../n7-common";

/*
 * ==========================================
 * JOURNAL ENTRY — /accounting/journal-entries/:id
 * ==========================================
 *
 * GET /accounting/journal-entries/:id
 * (acc.journal-entry.view): lines, totals,
 * status, links to the original / reversal.
 *
 * Buttons follow the table in §7.1 and the
 * user's codes (entryActions):
 *   draft    Edit · Submit · Delete
 *   waiting  Approve · Reject
 *   posted   Reverse (not a reversal itself)
 *
 * Separation of duties: on your own entry,
 * with self-approval off, Approve is shown
 * disabled with the reason.
 *
 * Tabs: Lines · History (who did what, when,
 * and why for reject / reverse).
 */
export function JournalEntryDetailPage() {
  const {
    entryId = "",
  } =
    useParams();

  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const locale =
    i18n.resolvedLanguage ??
    "en";

  const query =
    useEntry(entryId);

  const entry =
    query.data;

  const {
    profile,
  } =
    useAccessProfile();

  const canCreate =
    useCan(ACC.entryCreate);

  const canApprove =
    useCan(ACC.entryApprove);

  const canVoid =
    useCan(ACC.entryVoid);

  const canViewSettings =
    useCan(ACC.periodView);

  /*
   * N7 §4: tag the whole posted entry's lines
   * with cost centers (PUT /cost-centers/tags).
   */
  const canTag =
    useCan(N7.centerTag);

  const [
    tagging,
    setTagging,
  ] =
    useState(false);

  const settings =
    useAccountingSettings(
      canViewSettings,
    );

  const [
    dialog,
    setDialog,
  ] =
    useState<EntryDialog | null>(null);

  const [
    editing,
    setEditing,
  ] =
    useState(false);

  const notFound =
    query.isError &&
    (toApiError(query.error)
      .code ===
      "JOURNAL_ENTRY_NOT_FOUND" ||
      toApiError(query.error)
        .status === 404);

  /*
   * Settings unknown (no acc.period.view):
   * don't block here — the server decides
   * (SELF_APPROVAL_NOT_ALLOWED).
   */
  const actions =
    entry
      ? entryActions(entry, {
          canCreate,
          canApprove,
          canVoid,
          isMine:
            Boolean(profile?.user.id) &&
            entry.createdBy ===
              profile?.user.id,
          allowSelfApproval:
            settings.data
              ?.allowSelfApproval ??
            true,
        })
      : null;

  return (
    <>
      <DetailPageTemplate
        error={query.error}
        status={
          query.isPending
            ? "loading"
            : notFound
              ? "notFound"
              : query.isError || !entry
                ? "error"
                : "ready"
        }
        onRetry={() => {
          void query.refetch();
        }}
        back={{
          to: "/accounting/journal-entries",
          label: t("entries.detail.back"),
        }}
        tabsLabel={t(
          "entries.detail.tabsLabel",
        )}
        header={{
          title: entry ? (
            <span
              dir="ltr"
              className="font-mono"
            >
              {entry.number}
            </span>
          ) : (
            ""
          ),
          subtitle: entry ? (
            <span className="inline-flex flex-wrap items-center gap-2">
              <CalendarDays
                aria-hidden="true"
                className="size-3.5"
              />
              {formatDay(
                entry.date,
                locale,
                {
                  dateStyle: "full",
                },
              )}
              {entry.description && (
                <span className="text-fg-secondary">
                  · {entry.description}
                </span>
              )}
            </span>
          ) : undefined,
          badges: entry ? (
            <>
              <EntryStatusBadge
                status={entry.status}
              />
              <EntryTypeBadge
                type={entry.type}
              />
              <FxEntryBadges
                hasFx={entry.hasFx}
                isStale={entry.fxIsStale}
              />
            </>
          ) : undefined,
          actions:
            entry && actions ? (
              <div className="flex flex-wrap gap-2">
                {canTag && entry.status === "posted" && entry.lines.length > 0 && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setTagging(true)
                    }
                  >
                    <Tags
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("costCenters.tags.title")}
                  </Button>
                )}
                {actions.submit && (
                  <Button
                    onClick={() =>
                      setDialog("submit")
                    }
                  >
                    <Send
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("entries.actions.submit")}
                  </Button>
                )}
                {actions.edit && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setEditing(true)
                    }
                  >
                    <Pencil
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("entries.actions.edit")}
                  </Button>
                )}
                {actions.remove && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDialog("delete")
                    }
                  >
                    <Trash2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("entries.actions.delete")}
                  </Button>
                )}
                {actions.approve && (
                  <Button
                    disabled={
                      actions.approveBlocked
                    }
                    onClick={() =>
                      setDialog("approve")
                    }
                  >
                    <BadgeCheck
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("entries.actions.approve")}
                  </Button>
                )}
                {actions.reject && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDialog("reject")
                    }
                  >
                    <CircleX
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("entries.actions.reject")}
                  </Button>
                )}
                {actions.reverse && (
                  <Button
                    variant="outline"
                    onClick={() =>
                      setDialog("reverse")
                    }
                  >
                    <Undo2
                      aria-hidden="true"
                      className="size-4"
                    />
                    {t("entries.actions.reverse")}
                  </Button>
                )}
              </div>
            ) : undefined,
        }}
        notices={
          entry ? (
            <div className="space-y-3">
              {entry.bookName && (
                <p className="type-caption text-fg-secondary">{t("entries.detail.book", { name: entry.bookName })}</p>
              )}
              {actions?.approveBlocked && (
                <InfoBanner
                  tone="neutral"
                  icon={<ShieldAlert />}
                  title={t("entries.detail.selfApprovalTitle")}
                  description={t(
                    "entries.detail.selfApprovalDescription",
                  )}
                />
              )}
              {entry.status === "draft" &&
                entry.rejectionReason && (
                  <InfoBanner
                    tone="warning"
                    icon={<MessageSquareWarning />}
                    title={t("entries.detail.rejectedTitle")}
                    description={entry.rejectionReason}
                  />
                )}
              {entry.reversedById && (
                <InfoBanner
                  tone="danger"
                  icon={<Undo2 />}
                  title={t("entries.detail.reversedTitle")}
                  description={
                    entry.reversalReason ?? undefined
                  }
                  action={
                    <EntryRef
                      id={entry.reversedById}
                      number={
                        entry.reversedByNumber
                      }
                    />
                  }
                />
              )}
              {(entry.type === "payroll" ||
                entry.type === "advance") &&
                entry.status === "posted" && (
                  <InfoBanner
                    tone="info"
                    icon={<Users />}
                    title={t(
                      `entries.detail.automatic.${entry.type}.title`,
                    )}
                    description={t(
                      `entries.detail.automatic.${entry.type}.description`,
                    )}
                  />
                )}
              {entry.type === "inventory" &&
                entry.status === "posted" &&
                !entry.reversedById && (
                  <InfoBanner
                    tone="info"
                    icon={<Boxes />}
                    title={t("entries.detail.automaticTitle")}
                    description={t(
                      "entries.detail.automaticDescription",
                    )}
                    action={
                      <Link
                        to={`/inventory/ledger?from=${entry.date}&to=${entry.date}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        {t("entries.detail.toMovements")}
                        <ArrowUpRight
                          aria-hidden="true"
                          className="size-4 rtl:-scale-x-100"
                        />
                      </Link>
                    }
                  />
                )}
              {isCashVarianceEntry(entry.sourceModule, entry.lines.length) && (
                <InfoBanner
                  tone="info"
                  icon={<Wallet />}
                  title={t("entries.detail.cashVariance.title")}
                  description={t("entries.detail.cashVariance.description")}
                />
              )}
              {entry.groupEntries.length > 0 && (
                <InfoBanner
                  tone="info"
                  icon={<Layers />}
                  title={t("entries.detail.groupTitle")}
                  description={t("entries.detail.groupDescription")}
                  action={
                    <div className="flex flex-wrap gap-2">
                      {entry.groupEntries.map((item) => (
                        <span
                          key={item.id}
                          className="inline-flex items-center gap-1.5 type-caption text-fg-secondary"
                        >
                          {item.bookName}
                          <EntryRef
                            id={item.id}
                            number={item.number}
                          />
                        </span>
                      ))}
                    </div>
                  }
                />
              )}
              {["purchase", "receipt", "payment"].includes(entry.type) &&
                entry.status === "posted" && (
                  <InfoBanner
                    tone="info"
                    icon={<Workflow />}
                    title={t("entries.detail.fromSourceTitle", { module: t(`entries.type.${entry.type}`) })}
                    description={t("entries.detail.fromSourceDescription")}
                  />
                )}
              {entry.type === "closing" && (
                <InfoBanner
                  tone="info"
                  icon={<Lock />}
                  title={t("entries.detail.closingTitle")}
                  description={t("entries.detail.closingDescription")}
                />
              )}
              {entry.reversesId && (
                <InfoBanner
                  tone="info"
                  icon={<Undo2 />}
                  title={t("entries.detail.reversesTitle")}
                  action={
                    <EntryRef
                      id={entry.reversesId}
                      number={
                        entry.reversesNumber
                      }
                    />
                  }
                />
              )}
            </div>
          ) : undefined
        }
        tabs={
          entry
            ? [
                {
                  value: "lines",
                  label: t(
                    "entries.detail.tabs.lines",
                  ),
                  icon: (
                    <ListOrdered
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  count:
                    entry.lines.length,
                  content: (
                    <LinesTable
                      entry={entry}
                    />
                  ),
                },
                {
                  value: "history",
                  label: t(
                    "entries.detail.tabs.history",
                  ),
                  icon: (
                    <History
                      aria-hidden="true"
                      className="size-4"
                    />
                  ),
                  content: (
                    <Timeline
                      entry={entry}
                      locale={locale}
                    />
                  ),
                },
              ]
            : []
        }
      />

      {entry &&
        dialog && (
          <EntryActionDialog
            key={dialog}
            entry={entry}
            dialog={dialog}
            onOpenChange={(open) => {
              if (!open) {
                setDialog(null);
              }
            }}
          />
        )}

      {entry &&
        tagging && (
          <CostCenterTagsSheet
            entryId={entry.id}
            lines={entryTagLines(entry.lines)}
            onClose={() =>
              setTagging(false)
            }
          />
        )}

      {entry &&
        editing && (
          <JournalEntryFormSheet
            entry={entry}
            onOpenChange={setEditing}
          />
        )}
    </>
  );
}

function EntryRef({
  id,
  number,
}: {
  id: string;
  number: string | null;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  return (
    <Link
      to={`/accounting/journal-entries/${id}`}
      className="whitespace-nowrap rounded-sm font-mono type-body-sm font-semibold text-brand-primary underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
      dir="ltr"
    >
      {number ??
        t("entries.detail.open")}
    </Link>
  );
}

/*
 * #  Account  Branch  Note  Debit  Credit
 * … and the totals (always equal once
 * saved).
 */
function LinesTable({
  entry,
}: {
  entry: JournalEntry;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const canLedger =
    useCan(ACC.ledgerView);

  return (
    <div className="overflow-x-auto rounded-card border border-border bg-surface">
      <table className="w-full min-w-[40rem] text-start">
        <thead className="bg-surface-muted/60">
          <tr className="type-caption font-semibold uppercase tracking-wider text-fg-muted">
            <th className="w-10 px-4 py-2.5 text-start">
              #
            </th>
            <th className="px-4 py-2.5 text-start">
              {t("entries.columns.account")}
            </th>
            <th className="px-4 py-2.5 text-start">
              {t("entries.fields.branch")}
            </th>
            <th className="px-4 py-2.5 text-end">
              {t("entries.fields.debit")}
            </th>
            <th className="px-4 py-2.5 text-end">
              {t("entries.fields.credit")}
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-table-divider">
          {entry.lines.map(
            (line) => (
              <tr key={line.id}>
                <td className="px-4 py-3 type-caption text-fg-muted">
                  {line.lineNo}
                </td>
                <td className="px-4 py-3">
                  {canLedger ? (
                    <Link
                      to={`/accounting/general-ledger?account=${line.accountId}`}
                      className="rounded-sm type-body-sm font-medium text-fg hover:text-brand-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus-ring"
                    >
                      <span
                        dir="ltr"
                        className="font-mono text-fg-secondary"
                      >
                        {line.accountCode}
                      </span>{" "}
                      {line.accountName}
                    </Link>
                  ) : (
                    <span className="type-body-sm font-medium text-fg">
                      <span
                        dir="ltr"
                        className="font-mono text-fg-secondary"
                      >
                        {line.accountCode}
                      </span>{" "}
                      {line.accountName}
                    </span>
                  )}
                  {line.description && (
                    <p className="type-caption text-fg-muted">
                      {line.description}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 type-body-sm text-fg-secondary">
                  {line.branchName ?? "—"}
                </td>
                <td className="px-4 py-3 text-end">
                  <Amount
                    value={line.debit}
                  />
                  <FxLineNote
                    fx={line.fx}
                    side="debit"
                  />
                </td>
                <td className="px-4 py-3 text-end">
                  <Amount
                    value={line.credit}
                  />
                  <FxLineNote
                    fx={line.fx}
                    side="credit"
                  />
                </td>
              </tr>
            ),
          )}
        </tbody>
        <tfoot className="border-t-2 border-border bg-surface-muted/60">
          <tr>
            <td
              colSpan={3}
              className="px-4 py-3 type-body-sm font-semibold text-fg"
            >
              {t("entries.detail.totals")}
            </td>
            <td className="px-4 py-3 text-end">
              <Amount
                value={entry.totalDebit}
                strong
              />
            </td>
            <td className="px-4 py-3 text-end">
              <Amount
                value={entry.totalCredit}
                strong
              />
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

/*
 * Created → submitted → (rejected) →
 * approved / posted → reversed, with the
 * reasons.
 */
function Timeline({
  entry,
  locale,
}: {
  entry: JournalEntry;
  locale: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/accounting",
    );

  const steps = [
    {
      key: "created",
      at: entry.createdAt,
      icon: FilePen,
    },
    {
      key: "submitted",
      at: entry.submittedAt,
      icon: Send,
    },
    {
      key: "rejected",
      at: entry.rejectedAt,
      icon: CircleX,
      note: entry.rejectionReason,
    },
    {
      key: "approved",
      at: entry.approvedAt,
      icon: BadgeCheck,
    },
    {
      key: "posted",
      at:
        entry.approvedAt === entry.postedAt
          ? null
          : entry.postedAt,
      icon: BadgeCheck,
    },
    {
      key: "reversed",
      at: entry.reversedAt,
      icon: Undo2,
      note: entry.reversalReason,
    },
  ]
    .filter(
      (step): step is typeof step & { at: string } =>
        Boolean(step.at),
    )
    .sort((a, b) =>
      a.at.localeCompare(b.at),
    );

  return (
    <ol className="space-y-3">
      {steps.map(
        (step) => {
          const Icon =
            step.icon;

          return (
            <li
              key={step.key}
              className="flex items-start gap-3 rounded-card border border-border bg-surface px-4 py-3"
            >
              <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary">
                <Icon
                  aria-hidden="true"
                  className="size-4"
                />
              </span>
              <div className="min-w-0">
                <p className="type-body-sm font-semibold text-fg">
                  {t(
                    `entries.history.${step.key}`,
                  )}
                </p>
                <p className="type-caption text-fg-muted">
                  {formatDateTime(
                    step.at,
                    locale,
                  )}
                </p>
                {"note" in step &&
                  step.note && (
                    <p className="mt-1 type-body-sm italic text-fg-secondary">
                      {step.note}
                    </p>
                  )}
              </div>
            </li>
          );
        },
      )}
    </ol>
  );
}
