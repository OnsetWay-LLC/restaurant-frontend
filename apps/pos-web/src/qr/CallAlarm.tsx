import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  createPortal,
} from "react-dom";

import {
  BellRing,
  Footprints,
  Volume2,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  alarmCalls,
  linesText,
  loadCalls,
  noteHeard,
  pressesOf,
  requestStep,
  serviceStep,
  type WaiterRequest,
} from "./qr-api";

import {
  chimeReady,
  startSiren,
  stopSiren,
  unlockChime,
} from "./chime";
import {
  isNamedTable,
} from "../pos/table-label";

const POLL_MS = 3000;

/*
 * Fired by the calls screen after an answer,
 * so the alarm stops at once.
 */
export const CALLS_CHANGED = "onsetway:pos:calls-changed";

/*
 * ==========================================
 * THE CALL ALARM — on every POS screen
 * ==========================================
 *
 * While any table call waits and nobody has
 * taken it, the whole POS shakes, the edges
 * flash red and a loud bell rings, whatever
 * screen the cashier is on — and again when
 * the guest presses once more after "on my
 * way". "On my way" (here or on the calls
 * screen) stops it.
 *
 * Browsers only play sound after a tap: any tap
 * on the POS (the PIN pad, a button) unlocks it.
 */
export function CallAlarm({ branchId, onOpen }: { branchId: string; onOpen: () => void }) {
  const { t } = useTranslation("pos/qr");
  const [calls, setCalls] = useState<WaiterRequest[]>([]);
  const [service, setService] = useState(false);
  const [busy, setBusy] = useState(false);
  const [audible, setAudible] = useState(chimeReady);
  const heard = useRef<Map<string, number>>(new Map());

  const load = useCallback(
    () =>
      loadCalls(branchId)
        .then((reply) => {
          heard.current = noteHeard(heard.current, reply.rows);
          setService(reply.service);
          setCalls(alarmCalls(reply.rows, heard.current));
        })
        // offline or no access: no alarm, try again next round
        .catch(() => undefined),
    [branchId],
  );

  useEffect(() => {
    if (!branchId) return;

    heard.current = new Map();
    void load();
    const timer = window.setInterval(() => void load(), POLL_MS);
    const now = () => void load();

    window.addEventListener(CALLS_CHANGED, now);

    return () => {
      window.clearInterval(timer);
      window.removeEventListener(CALLS_CHANGED, now);
    };
  }, [branchId, load]);

  useEffect(() => {
    const unlock = () => {
      unlockChime();
      // resume() settles a moment later
      window.setTimeout(() => setAudible(chimeReady()), 300);
    };

    window.addEventListener("pointerdown", unlock, true);
    window.addEventListener("keydown", unlock, true);

    return () => {
      window.removeEventListener("pointerdown", unlock, true);
      window.removeEventListener("keydown", unlock, true);
    };
  }, []);

  const first = calls[0];
  const active = Boolean(first);

  useEffect(() => {
    if (!active) return;

    document.documentElement.classList.add("pos-call-alarm");
    startSiren();

    return () => {
      document.documentElement.classList.remove("pos-call-alarm");
      stopSiren();
    };
  }, [active]);

  if (!first) return null;

  const tableName = first.table_code?.trim() ?? "";
  // a table named in words ("طاولة 8") is not prefixed with the word for table again
  const alarmTitle = tableName && isNamedTable(tableName) ? t("alarm.titleNamed", { name: tableName }) : t("alarm.title", { code: tableName || "—" });
  const language = i18n.resolvedLanguage ?? "ar";
  const what = first.lines?.length ? linesText(first.lines, language, language === "ar" ? "، " : ", ") : t(`types.${first.sub_type ?? first.type}`);

  const answer = async () => {
    setBusy(true);

    try {
      // pressed again after "on my way": the waiter already has it
      if (first.status === "pending") await (service ? serviceStep(first.id, "acknowledge") : requestStep(first.id, "acknowledge"));
      heard.current.set(first.id, pressesOf(first));
      setCalls((current) => current.filter((row) => row.id !== first.id));
      window.dispatchEvent(new Event(CALLS_CHANGED));
    } catch {
      onOpen();
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <>
      <div aria-hidden="true" className="pos-call-flash pointer-events-none fixed inset-0 z-[90]" />
      <div role="alertdialog" aria-live="assertive" aria-label={alarmTitle} className="fixed inset-x-0 top-0 z-[100] flex flex-wrap items-center justify-center gap-3 bg-danger px-4 py-3 text-white shadow-2xl">
        <BellRing aria-hidden="true" className="size-8 shrink-0 animate-bounce" />
        <div className="min-w-0 text-center sm:text-start">
          <p className="text-xl font-extrabold">{alarmTitle}</p>
          <p className="font-semibold">
            {what}
            {first.note ? ` — “${first.note}”` : ""}
            {calls.length > 1 ? ` · ${t("alarm.waiting", { total: calls.length })}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={busy} onClick={() => void answer()} className="flex h-12 items-center gap-2 rounded-full bg-white px-5 text-lg font-bold text-danger shadow disabled:opacity-60">
            <Footprints aria-hidden="true" className="size-5" />
            {t("onMyWay")}
          </button>
          <button type="button" onClick={onOpen} className="h-12 rounded-full px-5 font-bold text-white ring-2 ring-white/80">
            {t("alarm.open")}
          </button>
          {!audible && (
            <button type="button" onClick={() => {
                unlockChime();
                window.setTimeout(() => setAudible(chimeReady()), 300);
              }} className="flex h-12 items-center gap-2 rounded-full px-4 font-bold text-white ring-2 ring-white/80">
              <Volume2 aria-hidden="true" className="size-5" />
              {t("turnOnSound")}
            </button>
          )}
        </div>
      </div>
    </>,
    document.body,
  );
}
