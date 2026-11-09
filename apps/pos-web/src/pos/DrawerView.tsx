import {
  useState,
} from "react";

import {
  Banknote,
  Calculator,
  DoorOpen,
  Lock,
  Play,
} from "lucide-react";

import {
  useQuery,
} from "@tanstack/react-query";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  StatTile,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  denominationsTotal,
  formatMoney,
  milliToNumber,
  parseAmount,
  toMilli,
} from "./money";

import {
  useSync,
} from "./offline/sync-store";

import {
  addCashMovement,
  approveCashMovement,
  approveVariance,
  closeShift,
  countDrawer,
  getCashSession,
  getVariance,
  openCashSession,
  openDrawerNoSale,
  openShift,
  rejectCashMovement,
} from "./pos-api";

import {
  usePos,
} from "./pos-context";

import {
  errorCode,
  errorData,
  showError,
} from "./pos-errors";

import {
  CASH_IN_REASONS,
  CASH_OUT_REASONS,
  DENOMINATIONS,
  isActiveOrder,
} from "./pos-logic";

import type {
  CashSession,
  CountResult,
  Shift,
} from "./pos-types";

import {
  rememberClosedShift,
} from "./shift-memory";

import {
  useOrdersList,
} from "./use-orders-list";

/*
 * ==========================================
 * SHIFT & DRAWER (§2, addendum §9)
 * ==========================================
 *
 * Open the shift → open the drawer with a
 * float → cash in/out, no-sale → blind count
 * (= closes the drawer) → variance → close
 * the shift (Z report).
 */
export function DrawerView() {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const sync = useSync();
  const offline = !sync.online;
  const [busy, setBusy] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [float, setFloat] = useState("");
  const lastSession = pos.cashSession ?? [...(pos.shift?.cash_sessions ?? [])].sort((a, b) => b.opened_at.localeCompare(a.opened_at))[0] ?? null;

  const act = async <T,>(key: string, run: () => Promise<T>, done?: (result: T) => void) => {
    setBusy(key);

    try {
      const result = await run();

      done?.(result);
      pos.refreshWork();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };

  const startShift = () =>
    act(
      "shift",
      async () => {
        try {
          return await openShift(pos.terminal.id);
        } catch (error) {
          /*
           * Already open: carry on with it.
           */
          if (errorCode(error) === "SES_SHIFT_ALREADY_OPEN" && errorData(error).shift) {
            return errorData(error).shift as Shift;
          }

          throw error;
        }
      },
      (shift) => setWarnings(shift.warnings ?? []),
    );

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 p-4">
      <h1 className="type-page-title text-fg">{t("drawer.title")}</h1>
      {offline && <InfoBanner tone="warning" title={t("offline.drawerBlocked")} />}
      {warnings.includes("ATT_NO_CHECK_IN") && <InfoBanner tone="warning" title={t("drawer.noCheckIn")} description={t("drawer.noCheckInHint")} />}

      {!pos.shift ? (
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-6 text-center shadow-sm">
          <Play aria-hidden="true" className="mx-auto size-10 text-brand-primary" />
          <p className="type-section-title text-fg">{t("drawer.noShift")}</p>
          <p className="type-body-sm text-fg-secondary">{t("drawer.noShiftHint")}</p>
          <Button size="touch" className="rounded-xl" disabled={offline || pos.workLoading} isLoading={busy === "shift"} onClick={() => void startShift()}>
            {t("drawer.openShift")}
          </Button>
        </section>
      ) : (
        <section className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
          <Badge variant="success">{t("drawer.shiftOpen")}</Badge>
          <span className="type-body-sm text-fg-secondary">{t("drawer.businessDate", { date: pos.shift.business_date })}</span>
          <span className="type-body-sm text-fg-secondary">
            <bdi>{new Date(pos.shift.opened_at).toLocaleString(i18n.language)}</bdi>
          </span>
        </section>
      )}

      {pos.shift && !pos.cashSession && (
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="flex items-center gap-2 type-section-title text-fg">
            <DoorOpen aria-hidden="true" className="size-5" />
            {t("drawer.openDrawer")}
          </h2>
          {lastSession && <p className="type-body-sm text-fg-secondary">{t("drawer.lastSession", { status: t(`sessionStatus.${lastSession.status}`) })}</p>}
          <div className="flex flex-wrap items-end gap-3">
            <FormField id="opening-float" label={t("drawer.float")} className="min-w-48 flex-1">
              <Input inputMode="decimal" dir="ltr" value={float} onChange={(event) => setFloat(event.target.value)} className="h-12 text-lg" />
            </FormField>
            <Button
              size="lg"
              className="rounded-xl"
              disabled={offline || parseAmount(float) === null}
              isLoading={busy === "session"}
              onClick={() => void act("session", () => openCashSession(pos.shift!.id, milliToNumber(parseAmount(float)!)), () => toast.success(t("drawer.drawerOpened")))}
            >
              {t("drawer.openDrawer")}
            </Button>
          </div>
        </section>
      )}

      {pos.cashSession && <OpenSession session={pos.cashSession} offline={offline} />}

      {lastSession && lastSession.status === "variance_flagged" && <VarianceBox session={lastSession} offline={offline} />}

      {pos.shift && <CloseShift shift={pos.shift} sessionOpen={Boolean(pos.cashSession)} offline={offline} />}
    </div>
  );
}

function OpenSession({ session, offline }: { session: CashSession; offline: boolean }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const money = (value: string | bigint | null | undefined) => formatMoney(value ?? null, session.currency_code, language);
  const detail = useQuery({ queryKey: ["pos", "cash-session", session.id], queryFn: () => getCashSession(session.id) });
  const [type, setType] = useState<"cash_in" | "cash_out">("cash_out");
  const [amount, setAmount] = useState("");
  const [reasonCode, setReasonCode] = useState<string>(CASH_OUT_REASONS[0]);
  const [note, setNote] = useState("");
  const [noSaleReason, setNoSaleReason] = useState("");
  const [counts, setCounts] = useState<Record<string, string>>({});
  const [counting, setCounting] = useState(false);
  const [countResult, setCountResult] = useState<CountResult | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const reasons = type === "cash_in" ? CASH_IN_REASONS : CASH_OUT_REASONS;
  const total = denominationsTotal(DENOMINATIONS.map((denomination) => ({ denomination, count: counts[denomination] ?? "" })));

  const act = async <T,>(key: string, run: () => Promise<T>, done?: (result: T) => void) => {
    setBusy(key);

    try {
      const result = await run();

      done?.(result);
      void detail.refetch();
    } catch (error) {
      showError(error);
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <section className="grid gap-3 sm:grid-cols-3">
        <StatTile icon={<Banknote className="size-5" />} label={t("drawer.float")} value={money(session.opening_float)} valueDir="ltr" />
        <StatTile icon={<Calculator className="size-5" />} label={t("drawer.expected")} value={detail.data?.expected_amount ? money(detail.data.expected_amount) : t("drawer.blind")} valueDir="ltr" />
        <StatTile icon={<DoorOpen className="size-5" />} label={t("drawer.status")} value={t(`sessionStatus.${session.status}`)} tone="success" />
      </section>

      {/* Cash in / out */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <h2 className="type-section-title text-fg">{t("drawer.movements")}</h2>
        <SegmentedControl aria-label={t("drawer.movements")}
          dir={i18n.dir()}
          value={type}
          onValueChange={(value) => {
            setType(value as "cash_in" | "cash_out");
            setReasonCode(value === "cash_in" ? CASH_IN_REASONS[0] : CASH_OUT_REASONS[0]);
          }}
          options={[
            { value: "cash_out", label: t("drawer.cashOut") },
            { value: "cash_in", label: t("drawer.cashIn") },
          ]}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <FormField id="movement-amount" label={t("drawer.amount")}>
            <Input inputMode="decimal" dir="ltr" value={amount} onChange={(event) => setAmount(event.target.value)} />
          </FormField>
          <FormField id="movement-reason" label={t("drawer.reason")}>
            <Select aria-label={t("drawer.reason")} dir={i18n.dir()} value={reasonCode} onValueChange={setReasonCode} options={reasons.map((value) => ({ value, label: t(`cashReason.${value}`) }))} />
          </FormField>
          <FormField id="movement-note" label={t("drawer.note")} required={reasonCode === "other"}>
            <Input maxLength={500} value={note} onChange={(event) => setNote(event.target.value)} />
          </FormField>
        </div>
        <Button
          disabled={offline || parseAmount(amount) === null || (reasonCode === "other" && !note.trim())}
          isLoading={busy === "movement"}
          onClick={() =>
            void act("movement", () => addCashMovement(session.id, { movement_type: type, amount: milliToNumber(parseAmount(amount)!), reason_code: reasonCode, reason_note: note.trim() || undefined }), (movement) => {
              setAmount("");
              setNote("");
              toast.success(movement.status === "pending_approval" ? t("drawer.movementPending") : t("drawer.movementDone"));
            })
          }
        >
          {t("drawer.addMovement")}
        </Button>

        {(detail.data?.movements ?? []).length > 0 && (
          <ul className="divide-y divide-border">
            {(detail.data?.movements ?? []).map((movement) => (
              <li key={movement.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="type-body-sm text-fg">
                  {t(`drawer.${movement.movement_type === "cash_in" ? "cashIn" : "cashOut"}`)} · {t(`cashReason.${movement.reason_code}`, { defaultValue: t("cashReason.other") })}
                  {movement.reason_note && <span className="text-fg-secondary"> — {movement.reason_note}</span>}
                </span>
                <span className="flex items-center gap-2">
                  <span className="type-body-sm font-semibold text-fg" dir="ltr">
                    {money(movement.amount)}
                  </span>
                  <Badge variant={movement.status === "applied" ? "success" : movement.status === "pending_approval" ? "warning" : "neutral"}>{t(`movementStatus.${movement.status}`)}</Badge>
                  {movement.flagged_for_review && <Badge variant="info">{t("drawer.flagged")}</Badge>}
                  {movement.status === "pending_approval" && (
                    <>
                      <Button size="sm" disabled={offline} isLoading={busy === `ok:${movement.id}`} onClick={() => void act(`ok:${movement.id}`, () => approveCashMovement(movement.id))}>
                        {t("drawer.approve")}
                      </Button>
                      <Button size="sm" variant="ghost" disabled={offline} isLoading={busy === `no:${movement.id}`} onClick={() => void act(`no:${movement.id}`, () => rejectCashMovement(movement.id, t("drawer.rejectedByManager")))}>
                        {t("drawer.reject")}
                      </Button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="type-caption text-fg-secondary">{t("drawer.approvalHint")}</p>
      </section>

      {/* No sale */}
      <section className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <FormField id="no-sale" label={t("drawer.noSale")} description={t("drawer.noSaleHint")} className="min-w-48 flex-1">
          <Input maxLength={200} value={noSaleReason} onChange={(event) => setNoSaleReason(event.target.value)} />
        </FormField>
        <Button
          variant="outline"
          disabled={offline || noSaleReason.trim().length < 3}
          isLoading={busy === "nosale"}
          onClick={() =>
            void act("nosale", () => openDrawerNoSale(pos.terminal.id, noSaleReason.trim()), () => {
              setNoSaleReason("");
              toast.success(t("drawer.noSaleDone"));
            })
          }
        >
          {t("drawer.openNoSale")}
        </Button>
      </section>

      {/* Blind count = close the drawer */}
      <section className="space-y-4 rounded-2xl border border-border bg-surface p-4 shadow-sm">
        <h2 className="flex items-center gap-2 type-section-title text-fg">
          <Lock aria-hidden="true" className="size-5" />
          {t("drawer.count")}
        </h2>
        <p className="type-body-sm text-fg-secondary">{t("drawer.countHint")}</p>
        {countResult ? (
          <InfoBanner
            tone={countResult.session_status === "closed" ? "success" : "warning"}
            title={countResult.session_status === "closed" ? t("drawer.countOk") : t("drawer.countFlagged")}
            description={t("drawer.varianceLine", { counted: money(countResult.variance.counted_amount), expected: money(countResult.variance.expected_amount), variance: money(countResult.variance.variance_amount) })}
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
              {DENOMINATIONS.map((denomination) => (
                <FormField key={denomination} id={`den-${denomination}`} label={<span dir="ltr">{money(denomination)}</span>}>
                  <Input inputMode="numeric" dir="ltr" placeholder="0" value={counts[denomination] ?? ""} onChange={(event) => setCounts((current) => ({ ...current, [denomination]: event.target.value }))} />
                </FormField>
              ))}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface-muted p-4">
              <span className="type-body text-fg">{t("drawer.counted")}</span>
              <span className="text-2xl font-bold text-fg" dir="ltr">
                {money(total)}
              </span>
            </div>
            <Button size="lg" className="rounded-xl" variant="destructive" disabled={offline} onClick={() => setCounting(true)}>
              {t("drawer.submitCount")}
            </Button>
          </>
        )}
      </section>

      <ConfirmDialog
        open={counting}
        onOpenChange={setCounting}
        title={t("drawer.countConfirmTitle")}
        description={t("drawer.countConfirm", { total: money(total) })}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("drawer.submitCount")}
        onConfirm={async () => {
          const breakdown = DENOMINATIONS.flatMap((denomination) => {
            const count = Number(counts[denomination] ?? "0");

            return Number.isInteger(count) && count > 0 ? [{ denomination: milliToNumber(toMilli(denomination)!), count }] : [];
          });

          await act("count", () => countDrawer(session.id, breakdown.length ? breakdown : [{ denomination: 1, count: 0 }]), (result) => {
            setCountResult(result);
            pos.refreshWork();
          });
          setCounting(false);
        }}
      />
    </>
  );
}

function VarianceBox({ session, offline }: { session: CashSession; offline: boolean }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const language = i18n.language;
  const variance = useQuery({ queryKey: ["pos", "variance", session.id], queryFn: () => getVariance(session.id) });
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const money = (value: string | null | undefined) => formatMoney(value ?? null, session.currency_code, language);

  return (
    <section className="space-y-3 rounded-2xl border border-warning/40 bg-surface p-4 shadow-sm">
      <h2 className="type-section-title text-fg">{t("drawer.varianceTitle")}</h2>
      {variance.data && <p className="type-body-sm text-fg">{t("drawer.varianceLine", { counted: money(variance.data.counted_amount), expected: money(variance.data.expected_amount), variance: money(variance.data.variance_amount) })}</p>}
      <p className="type-caption text-fg-secondary">{t("drawer.varianceHint")}</p>
      <Textarea rows={2} maxLength={1000} value={note} placeholder={t("drawer.resolution")} onChange={(event) => setNote(event.target.value)} />
      <Button
        disabled={offline || note.trim().length < 3}
        isLoading={busy}
        onClick={async () => {
          setBusy(true);

          try {
            await approveVariance(session.id, note.trim());
            toast.success(t("drawer.varianceApproved"));
            pos.refreshWork();
          } catch (error) {
            showError(error);
          } finally {
            setBusy(false);
          }
        }}
      >
        {t("drawer.approveVariance")}
      </Button>
    </section>
  );
}

/*
 * The server doesn't check open orders when
 * closing (§2.3): we warn here.
 */
function CloseShift({ shift, sessionOpen, offline }: { shift: Shift; sessionOpen: boolean; offline: boolean }) {
  const { t } = useTranslation("pos/pos");
  const pos = usePos();
  const orders = useOrdersList();
  const [asking, setAsking] = useState(false);
  const open = (orders.data ?? []).filter((row) => isActiveOrder(row.status)).length;

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4 shadow-sm">
      <h2 className="type-section-title text-fg">{t("drawer.closeShift")}</h2>
      {sessionOpen && <p className="type-body-sm text-fg-secondary">{t("drawer.countFirst")}</p>}
      {open > 0 && <InfoBanner tone="warning" title={t("drawer.openOrders", { count: open })} />}
      <Button variant="destructive" disabled={offline || sessionOpen} onClick={() => setAsking(true)}>
        {t("drawer.closeShift")}
      </Button>
      <ConfirmDialog
        open={asking}
        onOpenChange={setAsking}
        title={t("drawer.closeShift")}
        description={open > 0 ? t("drawer.closeWithOrders", { count: open }) : t("drawer.closeConfirm")}
        cancelLabel={t("common.cancel")}
        confirmLabel={t("drawer.closeShift")}
        confirmVariant="destructive"
        onConfirm={async () => {
          try {
            const result = await closeShift(shift.id);

            rememberClosedShift(shift.id);
            toast.success(t("drawer.shiftClosed", { no: result.z_report.sequence_no }));
            pos.refreshWork();
            pos.setView("reports");
          } catch (error) {
            showError(error);
          }

          setAsking(false);
        }}
      />
    </section>
  );
}
