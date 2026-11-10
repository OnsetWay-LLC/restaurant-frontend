import {
  useMemo,
  useState,
} from "react";

import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Banknote,
  HandCoins,
  Package,
  Scale,
  Wallet,
} from "lucide-react";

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
  ConfirmDialog,
  DataTable,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  SectionCard,
  Select,
  Sheet,
  SheetBody,
  SheetContent,
  Skeleton,
  StatTile,
  StatusBadge,
  Textarea,
  toast,
  type DataTableColumnDef,
  type StatusBadgeStatus,
} from "@onsetway/ui";

import {
  FormSheet,
  mapServerError,
  useErrorToast,
  type FormAlert,
} from "@onsetway/app-kit";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  shouldKeepIdempotencyKey,
  useIdempotencyKey,
} from "../../../lib/idempotency";

import {
  useMoney,
} from "../../../lib/money";

import {
  Pager,
} from "../../../templates/Pager";

import {
  DLV_OPS,
} from "../delivery-permissions";

import {
  useDrivers,
} from "../delivery.queries";

import {
  ReasonDialog,
} from "../orders/order-dialogs";

import {
  cleanAmount,
  positiveAmount,
  settlementProblems,
  varianceOf,
  varianceTone,
  type Settlement,
  type SettlementStatus,
} from "./driver-cash-logic";

import {
  useCreateSettlement,
  useHandover,
  useIssueFloat,
  usePosition,
  useReverseSettlement,
  useSettlement,
  useSettlements,
} from "./driver-cash.api";

/*
 * ==========================================
 * DRIVER CASH — /delivery/driver-cash
 * ==========================================
 *
 * D1_DLV §4. Pick a driver: what he took out
 * (float), collected, handed over and still
 * owes. Issue a float, take a handover, close
 * the day with a settlement (one journal
 * entry; reversed with a reason, never
 * deleted). The list shows every settlement.
 */
const PAGE_SIZE = 20;

const STATUS_TONE: Record<SettlementStatus, StatusBadgeStatus> = {
  posted: "success",
  reversed: "inactive",
  pending: "pending",
  other: "info",
};

type Dialog = { kind: "float" | "handover" | "settle" } | { kind: "detail"; id: string };

function useBranchPick() {
  const { branches, selectedBranchId } = useBranchContext();

  return selectedBranchId && selectedBranchId !== ALL_BRANCHES ? selectedBranchId : branches.length === 1 ? branches[0]!.id : "";
}

export function DriverCashPage() {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const branchId = useBranchPick();
  const canFloat = useCan(DLV_OPS.floatIssue);
  const canSettle = useCan(DLV_OPS.settlementManage);
  const [driverId, setDriverId] = useState("");
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog | null>(null);

  const drivers = useDrivers({ branchId: branchId || undefined, archived: "active", page: 1, limit: 100 });
  const position = usePosition(driverId, branchId);
  const settlements = useSettlements({ branchId: branchId || undefined, driverId: driverId || undefined, page, limit: PAGE_SIZE });
  const rows = settlements.data?.items ?? [];
  const pageCount = Math.max(1, Math.ceil((settlements.data?.total ?? 0) / PAGE_SIZE));
  const driver = (drivers.data?.items ?? []).find((row) => row.id === driverId) ?? null;

  const columns = useMemo<DataTableColumnDef<Settlement>[]>(
    () => [
      {
        id: "driver",
        header: t("driverCash.columns.driver"),
        cell: ({ row }) => (
          <div>
            <p className="font-semibold text-fg">{row.original.driverName}</p>
            {row.original.number && (
              <bdi
                dir="ltr"
                className="type-caption text-fg-muted"
              >
                {row.original.number}
              </bdi>
            )}
          </div>
        ),
      },
      {
        id: "date",
        header: t("driverCash.columns.date"),
        cell: ({ row }) => <bdi className="type-body-sm text-fg-secondary">{row.original.createdAt ? formatDateTime(row.original.createdAt, locale) : "—"}</bdi>,
      },
      {
        id: "expected",
        header: t("driverCash.columns.expected"),
        cell: ({ row }) => <bdi dir="ltr">{money.format(row.original.expected)}</bdi>,
      },
      {
        id: "handed",
        header: t("driverCash.columns.handedOver"),
        cell: ({ row }) => <bdi dir="ltr">{money.format(row.original.handedOver)}</bdi>,
      },
      {
        id: "variance",
        header: t("driverCash.columns.variance"),
        cell: ({ row }) => <Variance value={row.original.variance} />,
      },
      {
        id: "status",
        header: t("driverCash.columns.status"),
        cell: ({ row }) => <StatusBadge status={STATUS_TONE[row.original.status]}>{t(`driverCash.status.${row.original.status}`)}</StatusBadge>,
      },
      {
        id: "open",
        header: () => <span className="sr-only">{t("common.actions")}</span>,
        cell: ({ row }) => (
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setDialog({ kind: "detail", id: row.original.id })}
          >
            {t("driverCash.open")}
          </Button>
        ),
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, money.format],
  );

  return (
    <div className="space-y-5">
      <PageHeader
        title={t("driverCash.title")}
        description={t("driverCash.description")}
        actions={
          canSettle ? (
            <Button
              onClick={() => setDialog({ kind: "settle" })}
              disabled={!branchId}
            >
              <Scale
                aria-hidden="true"
                className="size-4"
              />
              {t("driverCash.settle")}
            </Button>
          ) : undefined
        }
      />

      {!branchId ? (
        <EmptyState
          title={t("driverCash.pickBranch")}
          description={t("driverCash.pickBranchHint")}
        />
      ) : (
        <SectionCard
          title={t("driverCash.position")}
          icon={<Wallet aria-hidden="true" />}
        >
          <div className="space-y-4">
            <FormField
              id="cash-driver"
              label={t("driverCash.driver")}
              className="sm:max-w-sm"
            >
              <Select
                aria-label={t("driverCash.driver")}
                dir={i18n.dir()}
                value={driverId}
                onValueChange={(value) => {
                  setDriverId(value === "all" ? "" : value);
                  setPage(1);
                }}
                placeholder={t("driverCash.pickDriver")}
                options={[{ value: "all", label: t("driverCash.allDrivers") }, ...(drivers.data?.items ?? []).map((row) => ({ value: row.id, label: row.name }))]}
              />
            </FormField>

            {driverId &&
              (position.isPending ? (
                <Skeleton className="h-24 w-full" />
              ) : position.isError ? (
                <ErrorState
                  title={t("driverCash.positionError")}
                  onRetry={() => {
                    void position.refetch();
                  }}
                  retryLabel={t("common.retry")}
                />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                    <StatTile
                      icon={<HandCoins aria-hidden="true" />}
                      label={t("driverCash.float")}
                      value={money.format(position.data.float)}
                      valueDir="ltr"
                    />
                    <StatTile
                      icon={<Banknote aria-hidden="true" />}
                      label={t("driverCash.collected")}
                      value={money.format(position.data.collected)}
                      valueDir="ltr"
                    />
                    <StatTile
                      icon={<ArrowDownToLine aria-hidden="true" />}
                      label={t("driverCash.handedOver")}
                      value={money.format(position.data.handedOver)}
                      valueDir="ltr"
                    />
                    <StatTile
                      icon={<Wallet aria-hidden="true" />}
                      label={t("driverCash.expected")}
                      value={money.format(position.data.expected)}
                      valueDir="ltr"
                      tone="info"
                    />
                  </div>
                  {position.data.openOrders !== null && position.data.openOrders > 0 && (
                    <p className="flex items-center gap-1.5 type-caption text-warning">
                      <Package
                        aria-hidden="true"
                        className="size-3.5"
                      />
                      {t("driverCash.openOrders", { count: position.data.openOrders })}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {canFloat && (
                      <Button
                        variant="outline"
                        onClick={() => setDialog({ kind: "float" })}
                      >
                        <ArrowUpFromLine
                          aria-hidden="true"
                          className="size-4"
                        />
                        {t("driverCash.issueFloat")}
                      </Button>
                    )}
                    {canSettle && (
                      <Button
                        variant="outline"
                        onClick={() => setDialog({ kind: "handover" })}
                      >
                        <ArrowDownToLine
                          aria-hidden="true"
                          className="size-4"
                        />
                        {t("driverCash.handover")}
                      </Button>
                    )}
                  </div>
                </>
              ))}
          </div>
        </SectionCard>
      )}

      <SectionCard title={t("driverCash.settlements")}>
        {settlements.isPending ? (
          <Skeleton className="h-48 w-full" />
        ) : settlements.isError ? (
          <ErrorState
            title={t("driverCash.listError")}
            onRetry={() => {
              void settlements.refetch();
            }}
            retryLabel={t("common.retry")}
          />
        ) : rows.length === 0 ? (
          <EmptyState title={t("driverCash.empty")} />
        ) : (
          <div
            className={`transition-opacity ${settlements.isPlaceholderData ? "opacity-60" : ""}`}
            aria-busy={settlements.isFetching}
          >
            <div className="hidden md:block">
              <DataTable
                data={rows}
                columns={columns}
                enableSorting={false}
                className="rounded-none border-0"
              />
            </div>
            <ul className="divide-y divide-table-divider md:hidden">
              {rows.map((row) => (
                <li key={row.id}>
                  <button
                    type="button"
                    onClick={() => setDialog({ kind: "detail", id: row.id })}
                    className="block w-full space-y-1 py-3 text-start"
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-fg">{row.driverName}</span>
                      <StatusBadge status={STATUS_TONE[row.status]}>{t(`driverCash.status.${row.status}`)}</StatusBadge>
                    </span>
                    <span className="flex items-center justify-between gap-2 type-caption text-fg-muted">
                      <bdi>{row.createdAt ? formatDateTime(row.createdAt, locale) : "—"}</bdi>
                      <Variance value={row.variance} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </SectionCard>

      <Pager
        page={page}
        pageCount={pageCount}
        onPageChange={setPage}
      />

      {(dialog?.kind === "float" || dialog?.kind === "handover") && driver && (
        <AmountDialog
          kind={dialog.kind}
          driverId={driver.id}
          driverName={driver.name}
          branchId={branchId}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog?.kind === "settle" && (
        <SettlementSheet
          branchId={branchId}
          initialDriverId={driverId}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
      {dialog?.kind === "detail" && (
        <SettlementDetail
          id={dialog.id}
          onOpenChange={(open) => !open && setDialog(null)}
        />
      )}
    </div>
  );
}

function Variance({
  value,
}: {
  value: string | null;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const tone = varianceTone(value);

  if (tone === "none") return <span className="type-body-sm text-fg-muted">{value === null ? "—" : t("driverCash.balanced")}</span>;

  return (
    <span className={`type-body-sm font-semibold ${tone === "short" ? "text-danger" : "text-warning"}`}>
      <bdi dir="ltr">{money.format(value, { signed: true })}</bdi> · {t(`driverCash.${tone}`)}
    </span>
  );
}

/*
 * Float out to the driver / cash handed in
 * during the day.
 */
function AmountDialog({
  kind,
  driverId,
  driverName,
  branchId,
  onOpenChange,
}: {
  kind: "float" | "handover";
  driverId: string;
  driverName: string;
  branchId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const errorToast = useErrorToast();
  const issue = useIssueFloat();
  const take = useHandover();
  const [amount, setAmount] = useState("");

  return (
    <ConfirmDialog
      open
      onOpenChange={onOpenChange}
      title={t(kind === "float" ? "driverCash.floatTitle" : "driverCash.handoverTitle", { name: driverName })}
      description={t(kind === "float" ? "driverCash.floatHint" : "driverCash.handoverHint")}
      cancelLabel={t("common.cancel")}
      confirmLabel={t(kind === "float" ? "driverCash.issueFloat" : "driverCash.handover")}
      confirmLoadingLabel={t("common.saving")}
      confirmVariant="primary"
      confirmDisabled={!positiveAmount(amount)}
      onConfirm={async () => {
        const body = { driver_id: driverId, branch_id: branchId, amount: cleanAmount(amount) };

        if (kind === "float") await issue.mutateAsync(body);
        else await take.mutateAsync(body);

        toast.success(t(kind === "float" ? "driverCash.floatDone" : "driverCash.handoverDone", { name: driverName }));
      }}
      onConfirmError={errorToast}
    >
      <FormField
        id="cash-amount"
        label={t("driverCash.amount")}
        required
      >
        <Input
          id="cash-amount"
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
          autoFocus
          value={amount}
          onChange={(event) => setAmount(event.target.value)}
        />
      </FormField>
    </ConfirmDialog>
  );
}

/*
 * End-of-day settlement: what the driver
 * hands over against what he owes; a gap
 * needs a reason. One Idempotency-Key per
 * open form.
 */
function SettlementSheet({
  branchId,
  initialDriverId,
  onOpenChange,
}: {
  branchId: string;
  initialDriverId: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const money = useMoney();
  const idempotency = useIdempotencyKey();
  const create = useCreateSettlement();
  const drivers = useDrivers({ branchId, archived: "active", page: 1, limit: 100 });
  const [values, setValues] = useState({ driverId: initialDriverId, branchId, handedOver: "", reason: "" });
  const [tried, setTried] = useState(false);
  const [alert, setAlert] = useState<FormAlert | null>(null);
  const position = usePosition(values.driverId, branchId);
  const expected = position.data?.expected ?? null;
  const problems = settlementProblems(values, expected);
  const variance = values.handedOver.trim() ? varianceOf(expected, cleanAmount(values.handedOver)) : null;
  const shown = (key: keyof typeof problems) => (tried && problems[key] ? t(`driverCash.errors.${problems[key]}`) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      size="md"
      title={t("driverCash.settleTitle")}
      description={t("driverCash.settleHint")}
      submitLabel={t("driverCash.settle")}
      isSubmitting={create.isPending}
      isDirty={values.handedOver !== "" || values.reason !== ""}
      alert={alert}
      onSubmit={async () => {
        setTried(true);
        setAlert(null);

        if (Object.keys(problems).length > 0) return;

        try {
          await create.mutateAsync({
            body: { driver_id: values.driverId, branch_id: branchId, handed_over: cleanAmount(values.handedOver), ...(values.reason.trim() ? { reason: values.reason.trim() } : {}) },
            key: idempotency.key,
          });
          idempotency.renew();
          toast.success(t("driverCash.settled"));
          onOpenChange(false);
        } catch (error) {
          if (!shouldKeepIdempotencyKey(error)) idempotency.renew();

          setAlert(mapServerError(error).alert ?? { messageKey: "server.GENERIC" });
        }
      }}
    >
      <FormField
        id="settle-driver"
        label={t("driverCash.driver")}
        required
        error={shown("driverId")}
      >
        <Select
          aria-label={t("driverCash.driver")}
          dir={i18n.dir()}
          value={values.driverId}
          onValueChange={(driverId) => setValues({ ...values, driverId })}
          placeholder={t("driverCash.pickDriver")}
          options={(drivers.data?.items ?? []).map((row) => ({ value: row.id, label: row.name }))}
        />
      </FormField>

      {values.driverId && (
        <DescriptionList>
          <DescriptionItem
            label={t("driverCash.expected")}
            value={position.isPending ? <Skeleton className="h-4 w-20" /> : <bdi dir="ltr">{money.format(expected)}</bdi>}
          />
          {variance !== null && (
            <DescriptionItem
              label={t("driverCash.columns.variance")}
              value={<Variance value={variance} />}
            />
          )}
        </DescriptionList>
      )}

      <FormField
        id="settle-amount"
        label={t("driverCash.handedOverNow")}
        required
        error={shown("handedOver")}
      >
        <Input
          id="settle-amount"
          dir="ltr"
          inputMode="decimal"
          autoComplete="off"
          value={values.handedOver}
          onChange={(event) => setValues({ ...values, handedOver: event.target.value })}
        />
      </FormField>

      <FormField
        id="settle-reason"
        label={t("driverCash.reason")}
        description={t("driverCash.reasonHint")}
        required={varianceTone(variance) !== "none"}
        error={shown("reason")}
      >
        <Textarea
          id="settle-reason"
          rows={2}
          maxLength={300}
          value={values.reason}
          onChange={(event) => setValues({ ...values, reason: event.target.value })}
        />
      </FormField>
    </FormSheet>
  );
}

function SettlementDetail({
  id,
  onOpenChange,
}: {
  id: string;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation("restaurant/delivery");
  const locale = i18n.resolvedLanguage ?? "en";
  const money = useMoney();
  const canReverse = useCan(DLV_OPS.settlementManage);
  const query = useSettlement(id);
  const reverse = useReverseSettlement();
  const [reversing, setReversing] = useState(false);
  const row = query.data;

  return (
    <Sheet
      open
      onOpenChange={onOpenChange}
    >
      <SheetContent
        size="md"
        title={row ? t("driverCash.detailTitle", { name: row.driverName }) : t("driverCash.detailLoading")}
        closeLabel={t("common.close")}
      >
        <SheetBody className="space-y-4">
          {query.isPending ? (
            <Skeleton className="h-48 w-full" />
          ) : query.isError || !row ? (
            <ErrorState
              title={t("driverCash.detailError")}
              onRetry={() => {
                void query.refetch();
              }}
              retryLabel={t("common.retry")}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={STATUS_TONE[row.status]}>{t(`driverCash.status.${row.status}`)}</StatusBadge>
                {row.posted && <Badge variant="info">{t("driverCash.journalPosted")}</Badge>}
              </div>
              <DescriptionList>
                {row.number && (
                  <DescriptionItem
                    label={t("driverCash.number")}
                    value={<bdi dir="ltr">{row.number}</bdi>}
                  />
                )}
                {row.branchName && (
                  <DescriptionItem
                    label={t("orders.fields.branch")}
                    value={row.branchName}
                  />
                )}
                <DescriptionItem
                  label={t("driverCash.columns.date")}
                  value={<bdi>{row.createdAt ? formatDateTime(row.createdAt, locale) : "—"}</bdi>}
                />
                {row.createdBy && (
                  <DescriptionItem
                    label={t("driverCash.by")}
                    value={row.createdBy}
                  />
                )}
                <DescriptionItem
                  label={t("driverCash.expected")}
                  value={<bdi dir="ltr">{money.format(row.expected)}</bdi>}
                />
                <DescriptionItem
                  label={t("driverCash.handedOver")}
                  value={<bdi dir="ltr">{money.format(row.handedOver)}</bdi>}
                />
                <DescriptionItem
                  label={t("driverCash.columns.variance")}
                  value={<Variance value={row.variance} />}
                />
                {row.reason && (
                  <DescriptionItem
                    label={t("driverCash.reason")}
                    value={row.reason}
                  />
                )}
                {row.reversalReason && (
                  <DescriptionItem
                    label={t("driverCash.reversalReason")}
                    value={row.reversalReason}
                  />
                )}
              </DescriptionList>
              {canReverse && row.status === "posted" && (
                <Button
                  variant="destructive-outline"
                  onClick={() => setReversing(true)}
                >
                  {t("driverCash.reverse")}
                </Button>
              )}
            </>
          )}
        </SheetBody>
      </SheetContent>

      {reversing && row && (
        <ReasonDialog
          title={t("driverCash.reverseTitle", { name: row.driverName })}
          description={t("driverCash.reverseHint")}
          confirmLabel={t("driverCash.reverse")}
          onOpenChange={(open) => !open && setReversing(false)}
          onSubmit={async (reason) => {
            await reverse.mutateAsync({ id: row.id, reason });
            toast.success(t("driverCash.reversed"));
          }}
        />
      )}
    </Sheet>
  );
}
