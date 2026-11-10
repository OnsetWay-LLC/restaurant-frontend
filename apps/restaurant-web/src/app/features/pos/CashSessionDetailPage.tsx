import {
  useState,
} from "react";

import {
  Calculator,
  Check,
  Coins,
  HandCoins,
  Scale,
  X,
} from "lucide-react";

import {
  Link,
  useParams,
} from "react-router-dom";

import {
  useCan,
} from "@onsetway/access-control";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  IconButton,
  InfoBanner,
  StatTile,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  toast,
} from "@onsetway/ui";

import {
  createIdempotencyKey,
} from "../../lib/idempotency";

import {
  useMoney,
} from "../../lib/money";

import {
  DetailPageTemplate,
} from "../../templates/DetailPageTemplate";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  HandoverSheet,
} from "./HandoverSheet";

import {
  POS,
  useApproveMovement,
  useApproveVariance,
  useCashSession,
  useRejectMovement,
  useStaff,
  useTerminalNames,
  useVariance,
} from "./pos-common";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  VARIANCE_TONE,
  varianceTone,
} from "./pos-logic";

import type {
  CashMovement,
} from "./pos-types";

import {
  DrawerReturnsCard,
} from "./DrawerReturnsCard";

import {
  Fact,
  ReasonSheet,
} from "./pos-ui";

const SESSION_TONE = { open: "success", closed: "neutral", variance_flagged: "danger", reconciled: "info" } as const;
const MOVEMENT_TONE = { applied: "success", pending_approval: "warning", rejected: "neutral" } as const;

/*
 * ==========================================
 * CASH DRAWER — /pos/cash-sessions/:id (§2.4)
 * ==========================================
 *
 * The drawer's float, cash in and out (big cash
 * outs wait for approval by someone else), the
 * blind count and its difference, and the
 * handover of the cash.
 */
export function CashSessionDetailPage() {
  const { t } = useTranslation("restaurant/pos");
  const language = i18n.resolvedLanguage ?? "en";
  const { id } = useParams();
  const { format } = useMoney();
  const showError = usePosErrorToast();
  const staff = useStaff();
  const canApproveMovement = useCan(POS.movementApprove);
  const canApproveVariance = useCan(POS.varianceApprove);
  const canHandover = useCan(POS.handoverCreate);
  const query = useCashSession(id);
  const session = query.data;
  const terminalName = useTerminalNames(session?.branch_id);
  const variance = useVariance(id, Boolean(session && session.status !== "open"));
  const approveMovement = useApproveMovement();
  const rejectMovement = useRejectMovement();
  const approveVariance = useApproveVariance();
  const [rejecting, setRejecting] = useState<CashMovement | null>(null);
  const [approving, setApproving] = useState(false);
  const [handover, setHandover] = useState(false);
  const counted = variance.data?.counted_amount ?? null;

  return (
    <>
      <DetailPageTemplate
        status={query.isPending ? "loading" : query.isError ? ((query.error as { response?: { status?: number } })?.response?.status === 404 ? "notFound" : "error") : "ready"}
        error={query.error}
        onRetry={() => void query.refetch()}
        back={{ to: "/pos/cash-sessions", label: t("sessions.back") }}
        tabsLabel={t("sessions.tabs")}
        header={{
          title: session ? t("sessions.titleOf", { name: staff.nameOf(session.cashier_user_id) }) : "",
          subtitle: session ? <bdi>{terminalName(session.terminal_id)}</bdi> : undefined,
          status: session ? <Badge variant={SESSION_TONE[session.status] ?? "neutral"}>{t(`sessions.statuses.${session.status}`)}</Badge> : undefined,
          actions: session ? (
            <div className="flex flex-wrap gap-2">
              <Link to={`/pos/shifts/${session.shift_id}`} className="type-body-sm text-brand-primary underline-offset-4 hover:underline">{t("sessions.openShift")}</Link>
              {canHandover && (session.status === "closed" || session.status === "reconciled") && (
                <Button variant="outline" onClick={() => setHandover(true)}>
                  <HandCoins aria-hidden="true" className="size-4" />
                  {t("handovers.add")}
                </Button>
              )}
            </div>
          ) : undefined,
        }}
        notices={
          session?.status === "variance_flagged" && (
            <InfoBanner
              tone="danger"
              title={t("sessions.flagged")}
              description={t("sessions.flaggedHint")}
              action={canApproveVariance ? <Button size="sm" onClick={() => setApproving(true)}>{t("sessions.approveVariance")}</Button> : undefined}
            />
          )
        }
        tabs={[
          {
            value: "summary",
            label: t("sessions.summary"),
            content: session && (
              <div className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <StatTile icon={<Coins aria-hidden="true" className="size-5" />} label={t("sessions.float")} value={format(session.opening_float)} />
                  <StatTile icon={<Calculator aria-hidden="true" className="size-5" />} label={t("sessions.expected")} value={session.expected_amount === null ? t("sessions.hidden") : format(session.expected_amount)} />
                  <StatTile
                    icon={<Scale aria-hidden="true" className="size-5" />}
                    label={t("sessions.variance")}
                    value={variance.data ? format(variance.data.variance_amount, { signed: true }) : "—"}
                    tone={variance.data ? (varianceTone(variance.data.variance_amount) === "neutral" ? "neutral" : varianceTone(variance.data.variance_amount)) : "neutral"}
                  />
                </div>
                {variance.data && (
                  <Card title={t("sessions.count")} aside={<Badge variant={VARIANCE_TONE[variance.data.variance_status]}>{t(`sessions.varianceStatuses.${variance.data.variance_status}`)}</Badge>}>
                    <dl className="grid gap-4 sm:grid-cols-4">
                      <Fact label={t("sessions.expected")} value={format(variance.data.expected_amount)} />
                      <Fact label={t("sessions.counted")} value={format(variance.data.counted_amount)} />
                      <Fact label={t("sessions.threshold")} value={format(variance.data.threshold_amount)} />
                      <Fact label={t("sessions.resolution")} value={<bdi>{variance.data.resolution_note || "—"}</bdi>} />
                    </dl>
                  </Card>
                )}
                <Card title={t("sessions.details")}>
                  <dl className="grid gap-4 sm:grid-cols-3">
                    <Fact label={t("sessions.openedAt")} value={formatDateTime(session.opened_at, language)} />
                    <Fact label={t("sessions.closedAt")} value={session.closed_at ? formatDateTime(session.closed_at, language) : "—"} />
                  </dl>
                </Card>
                <DrawerReturnsCard cashSessionId={session.id} />
              </div>
            ),
          },
          {
            value: "movements",
            label: t("sessions.movements"),
            count: session?.movements.length,
            content: session && (
              session.movements.length === 0 ? (
                <p className="type-body-sm text-fg-secondary">{t("sessions.noMovements")}</p>
              ) : (
                <div className="overflow-x-auto rounded-card border border-border bg-surface">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>{t("sessions.movementType")}</TableHead>
                        <TableHead>{t("invoices.amount")}</TableHead>
                        <TableHead>{t("common.reason")}</TableHead>
                        <TableHead>{t("sessions.by")}</TableHead>
                        <TableHead>{t("common.status")}</TableHead>
                        {canApproveMovement && <TableHead>{t("common.actions")}</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {session.movements.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell>
                            {t(`sessions.types.${row.movement_type}`)}
                            {row.flagged_for_review && <Badge variant="warning" className="ms-2">{t("sessions.review")}</Badge>}
                          </TableCell>
                          <TableCell className="tabular-nums">{format(row.amount)}</TableCell>
                          <TableCell>
                            {t(`sessions.reasons.${row.reason_code}`, { defaultValue: t("sessions.reasons.other") })}
                            {row.reason_note && <p className="type-caption text-fg-secondary"><bdi>{row.reason_note}</bdi></p>}
                          </TableCell>
                          <TableCell>
                            <bdi>{staff.nameOf(row.performed_by)}</bdi>
                            <p className="type-caption text-fg-secondary">{formatDateTime(row.performed_at, language)}</p>
                          </TableCell>
                          <TableCell>
                            <Badge variant={MOVEMENT_TONE[row.status] ?? "neutral"}>{t(`sessions.movementStatuses.${row.status}`)}</Badge>
                            {row.rejection_reason && <p className="type-caption text-fg-secondary"><bdi>{row.rejection_reason}</bdi></p>}
                          </TableCell>
                          {canApproveMovement && (
                            <TableCell>
                              {row.status === "pending_approval" && (
                                <span className="flex gap-1">
                                  <IconButton
                                    variant="ghost"
                                    aria-label={t("sessions.approveMovement")}
                                    icon={<Check />}
                                    disabled={approveMovement.isPending}
                                    onClick={() => {
                                      void approveMovement
                                        .mutateAsync(row.id)
                                        .then(() => toast.success(t("sessions.movementApproved")))
                                        .catch(showError);
                                    }}
                                  />
                                  <IconButton variant="ghost" aria-label={t("sessions.rejectMovement")} icon={<X />} onClick={() => setRejecting(row)} />
                                </span>
                              )}
                            </TableCell>
                          )}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )
            ),
          },
        ]}
      />

      {rejecting && (
        <ReasonSheet
          title={t("sessions.rejectTitle", { amount: format(rejecting.amount) })}
          label={t("common.reason")}
          submitLabel={t("sessions.rejectMovement")}
          destructive
          onClose={() => setRejecting(null)}
          onSubmit={async (reason) => {
            await rejectMovement.mutateAsync({ id: rejecting.id, reason });
            toast.success(t("sessions.movementRejected"));
          }}
        />
      )}
      {approving && session && (
        <ReasonSheet
          title={t("sessions.approveVariance")}
          description={t("sessions.approveVarianceHint")}
          label={t("sessions.resolution")}
          submitLabel={t("sessions.approveVariance")}
          max={1000}
          onClose={() => setApproving(false)}
          onSubmit={async (note) => {
            await approveVariance.mutateAsync({ sessionId: session.id, note, key: createIdempotencyKey() });
            toast.success(t("sessions.varianceApproved"));
          }}
        />
      )}
      {handover && session && <HandoverSheet source={{ cashSessionId: session.id }} counted={counted} onClose={() => setHandover(false)} />}
    </>
  );
}
