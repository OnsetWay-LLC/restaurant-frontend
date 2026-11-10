import {
  useState,
} from "react";

import type {
  ReactNode,
} from "react";

import {
  ArrowLeftRight,
  Check,
  ClipboardList,
  FileStack,
  Inbox,
  X,
} from "lucide-react";

import {
  Link,
} from "react-router-dom";

import {
  formatDateTime,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  PageHeader,
  Skeleton,
} from "@onsetway/ui";

import {
  DOCUMENT_PATH,
  isParentBranchLevel,
} from "./approvals-logic";

import type {
  Decision,
} from "./approvals.api";

import {
  useApprovalInbox,
} from "./approvals.queries";

import type {
  ApprovalDocumentType,
  InboxItem,
} from "./approvals.types";

import {
  DecisionDialog,
} from "./components/DecisionDialog";

/*
 * ==========================================
 * WAITING FOR MY SIGNATURE — /approvals
 * ==========================================
 *
 * APR §3: GET /approvals/inbox — the
 * vouchers, transfers and stock counts whose
 * current level I may sign (by role in this
 * branch / the whole restaurant, or by name).
 * Each shows its step ("Level 2 of 3 —
 * Finance"), who made and sent it, and can be
 * approved or rejected right here, or opened.
 *
 * No permission: the policy says who signs.
 */
const ICON: Record<ApprovalDocumentType, ReactNode> = {
  inv_voucher: <FileStack />,
  trf_transfer: <ArrowLeftRight />,
  inv_stock_count: <ClipboardList />,
  pur_request: <ClipboardList />,
  pur_order: <FileStack />,
  pur_invoice: <FileStack />,
};

export function ApprovalInboxPage() {
  const {
    t,
    i18n,
  } =
    useTranslation(
      "restaurant/approvals",
    );

  const inbox =
    useApprovalInbox();

  const [
    deciding,
    setDeciding,
  ] =
    useState<{ item: InboxItem; decision: Decision } | null>(null);

  const items =
    inbox.data ?? [];

  return (
    <section className="space-y-5">
      <PageHeader
        title={t("inbox.title")}
        description={t("inbox.description")}
      />

      {inbox.isPending ? (
        <Skeleton className="h-48 w-full" />
      ) : inbox.isError ? (
        <ErrorState
          title={t("inbox.error")}
          onRetry={() => {
            void inbox.refetch();
          }}
          retryLabel={t("settings.retry")}
        />
      ) : items.length === 0 ? (
        <div className="rounded-card border border-border bg-surface">
          <EmptyState
            icon={
              <Inbox
                aria-hidden="true"
                className="size-6"
              />
            }
            title={t("inbox.empty")}
            description={t("inbox.emptyHint")}
          />
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-surface">
          {items.map((item) => (
            <li
              key={`${item.documentType}-${item.documentId}`}
              className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center"
            >
              <span
                aria-hidden="true"
                className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-primary [&>svg]:size-5"
              >
                {ICON[item.documentType]}
              </span>

              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2">
                  <Link
                    to={`${DOCUMENT_PATH[item.documentType]}/${item.documentId}`}
                    className="font-semibold text-fg hover:text-brand-primary hover:underline"
                  >
                    {t(`documents.one.${item.documentType}`)}{" "}
                    <span
                      dir="ltr"
                      className="font-mono"
                    >
                      {item.documentNumber}
                    </span>
                  </Link>
                  <Badge variant="warning">
                    {t("inbox.step", { n: item.levelNo, total: item.totalLevels })}
                    {item.levelName ? ` — ${isParentBranchLevel(item.levelName) ? t("path.parentBranch") : item.levelName}` : ""}
                  </Badge>
                </p>
                {/* each part isolated: Latin names next to dates would otherwise mix in RTL */}
                <p className="type-caption text-fg-muted">
                  {[
                    item.branchName,
                    item.createdBy && t("inbox.madeBy", { name: item.createdBy }),
                    item.submittedBy && item.submittedBy !== item.createdBy && t("inbox.sentBy", { name: item.submittedBy }),
                    item.submittedAt && formatDateTime(item.submittedAt, i18n.resolvedLanguage ?? "en"),
                  ]
                    .filter(Boolean)
                    .map((part, index) => (
                      <span key={index}>
                        {index > 0 && " · "}
                        <bdi>{part}</bdi>
                      </span>
                    ))}
                </p>
              </div>

              <div className="flex shrink-0 gap-2">
                <Button
                  size="sm"
                  onClick={() => setDeciding({ item, decision: "approve" })}
                >
                  <Check
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("decide.approve.button")}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setDeciding({ item, decision: "reject" })}
                >
                  <X
                    aria-hidden="true"
                    className="size-4"
                  />
                  {t("decide.reject.button")}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {deciding && (
        <DecisionDialog
          key={`${deciding.item.documentId}-${deciding.decision}`}
          documentType={deciding.item.documentType}
          documentId={deciding.item.documentId}
          documentNumber={deciding.item.documentNumber}
          decision={deciding.decision}
          onOpenChange={(open) => {
            if (!open) {
              setDeciding(null);
            }
          }}
        />
      )}
    </section>
  );
}
