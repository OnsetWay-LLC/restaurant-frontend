import {
  useEffect,
  useRef,
  useState,
} from "react";

import {
  BellRing,
  Check,
  ClipboardList,
  Footprints,
  Volume2,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  EmptyState,
  Input,
  Select,
} from "@onsetway/ui";

import {
  playChime,
  unlockChime,
} from "./chime";

import {
  convertDraft,
  linesText,
  listBranches,
  listDrafts,
  listRequests,
  listServiceCalls,
  minutesSince,
  rejectDraft,
  requestStep,
  ringCounts,
  ringDue,
  ringing,
  serviceStep,
  type Branch,
  type QrDraft,
  type WaiterRequest,
} from "./qr-api";

import {
  watchServiceCalls,
} from "./service-stream";

const POLL_MS = 3000;
const RING_MS = 4000;
const BRANCH_KEY = "onsetway:pos:qr-branch";

/*
 * Calls from the service list (C1 §8) when the
 * server has it, else the QR requests.
 */
async function loadCalls(branch: string): Promise<{ rows: WaiterRequest[]; service: boolean }> {
  const calls = await listServiceCalls(branch);

  return calls ? { rows: calls, service: true } : { rows: await listRequests(branch), service: false };
}

function readBranch(): string {
  try {
    return localStorage.getItem(BRANCH_KEY) ?? "";
  } catch {
    return "";
  }
}

/*
 * ==========================================
 * TABLE CALLS — the waiter's screen
 * ==========================================
 *
 * Calls and orders from the table QR, fresh
 * every few seconds. While a call is waiting
 * nobody has taken, the screen chimes again and
 * again; "on my way" stops it, "done" clears it.
 * C1 §8: with the service-call list, each call
 * shows what was asked for, and the chime
 * follows the server's ring counter.
 */
export function WaiterCalls() {
  const { t } = useTranslation("pos/qr");
  const [branches, setBranches] = useState<Branch[]>([]);
  const [branchId, setBranchId] = useState(readBranch);
  const [requests, setRequests] = useState<WaiterRequest[]>([]);
  const [drafts, setDrafts] = useState<QrDraft[]>([]);
  const [failure, setFailure] = useState<string | null>(null);
  const [sound, setSound] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [rejecting, setRejecting] = useState<{ id: string; reason: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [serviceMode, setServiceMode] = useState(false);
  /*
   * C1 §8: the live service-call stream; while
   * it delivers, only the QR orders are polled.
   */
  const [live, setLive] = useState(false);
  const counts = useRef<Map<string, number>>(new Map());
  const language = i18n.resolvedLanguage ?? "ar";

  useEffect(() => {
    listBranches()
      .then((rows) => {
        setBranches(rows);
        setBranchId((current) => (rows.some((row) => row.id === current) ? current : (rows[0]?.id ?? "")));
      })
      .catch(() => setFailure(t("errors.load")));
  }, [t]);

  useEffect(() => {
    if (!branchId) return;

    try {
      localStorage.setItem(BRANCH_KEY, branchId);
    } catch {
      // per-device convenience only
    }

    let stop = false;

    const load = () =>
      Promise.all([live ? null : loadCalls(branchId), listDrafts(branchId)])
        .then(([nextCalls, nextDrafts]) => {
          if (stop) return;

          if (nextCalls) {
            setServiceMode(nextCalls.service);
            setRequests(nextCalls.rows);
          }

          setDrafts(nextDrafts);
          setFailure(null);
          setNow(Date.now());
        })
        .catch(() => !stop && setFailure(t("errors.load")));

    void load();
    const timer = window.setInterval(load, POLL_MS);

    return () => {
      stop = true;
      window.clearInterval(timer);
    };
  }, [branchId, live, t]);

  useEffect(() => {
    if (!branchId) return;

    counts.current = new Map();

    const stop = watchServiceCalls({
      branchId,
      onSnapshot: (snapshot) => {
        setServiceMode(true);
        setRequests(snapshot.calls);
        setFailure(null);
        setNow(Date.now());
      },
      onLive: setLive,
    });

    // another branch starts from polling until its stream answers
    return () => {
      stop();
      setLive(false);
    };
  }, [branchId]);

  /*
   * Chime while any call waits, every few
   * seconds, until someone takes it.
   */
  const waiting = ringing(requests);

  /*
   * Service calls: a chime for each new call
   * or each raise of its ring counter.
   */
  useEffect(() => {
    if (!serviceMode) return;

    if (sound && ringDue(counts.current, requests)) playChime();
    counts.current = ringCounts(requests);
  }, [serviceMode, sound, requests]);

  useEffect(() => {
    if (serviceMode || !sound || !waiting) return;

    playChime();
    const timer = window.setInterval(playChime, RING_MS);

    return () => window.clearInterval(timer);
  }, [serviceMode, sound, waiting]);

  const act = async (key: string, run: () => Promise<unknown>) => {
    setBusy(key);

    try {
      await run();
      const [nextCalls, nextDrafts] = await Promise.all([loadCalls(branchId), listDrafts(branchId)]);

      setServiceMode(nextCalls.service);
      setRequests(nextCalls.rows);
      setDrafts(nextDrafts);
    } catch (error) {
      const code = toApiError(error).code;

      setFailure(code && i18n.exists(`pos/qr:serverErrors.${code}`) ? t(`serverErrors.${code}`) : t("errors.action"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-5 px-4 py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="type-page-title text-fg">{t("title")}</h1>
          <p className="type-body-sm text-fg-secondary">{t("description")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {branches.length > 1 && (
            <div className="w-56">
              <Select aria-label={t("branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
            </div>
          )}
          <Button
            variant={sound ? "outline" : "primary"}
            onClick={() => {
              setSound(unlockChime());
              playChime();
            }}
          >
            <Volume2 aria-hidden="true" className="size-4" />
            {sound ? t("soundOn") : t("turnOnSound")}
          </Button>
        </div>
      </div>

      {!sound && <p className="rounded-card border border-warning/30 bg-warning/10 p-3 type-body-sm text-fg">{t("soundHint")}</p>}
      {failure && <p role="alert" className="rounded-card border border-danger/30 bg-danger/10 p-3 type-body-sm text-fg">{failure}</p>}

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 type-section-title text-fg">
          <BellRing aria-hidden="true" className="size-5" />
          {t("callsTitle")}
          {waiting && <span className="size-2.5 animate-ping rounded-full bg-danger" aria-hidden="true" />}
          {live && <Badge variant="success">{t("live")}</Badge>}
        </h2>
        {requests.length === 0 ? (
          <div className="rounded-card border border-border bg-surface py-8">
            <EmptyState icon={<Check aria-hidden="true" className="size-6" />} title={t("noCalls")} description={t("noCallsHint")} />
          </div>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {requests.map((row) => {
              const late = row.is_red && row.status === "pending";

              return (
                <li
                  key={row.id}
                  className={`space-y-3 rounded-card border-2 bg-surface p-4 ${late ? "border-danger" : row.status === "pending" ? "border-warning" : "border-border"}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="type-section-title text-fg">{t("table", { code: row.table_code ?? "—" })}</p>
                      {row.section_name && <p className="type-caption text-fg-secondary">{row.section_name}</p>}
                    </div>
                    <Badge variant={late ? "danger" : row.status === "pending" ? "warning" : "info"}>{t(`status.${row.status}`)}</Badge>
                  </div>
                  <p className="type-body font-semibold text-fg">{row.lines?.length ? linesText(row.lines, language, language === "ar" ? "، " : ", ") : t(`types.${row.sub_type ?? row.type}`)}</p>
                  {row.note && <p className="rounded-control bg-surface-muted p-2 type-body-sm text-fg">“{row.note}”</p>}
                  <p className="type-caption text-fg-secondary">
                    {t("since", { count: minutesSince(row.created_at, now) })}
                    {row.press_count > 1 && ` · ${t("pressed", { count: row.press_count })}`}
                  </p>
                  {(row.answered_by || row.assigned_name) && <p className="type-caption text-fg-secondary">{row.answered_by ? t("answeredBy", { name: row.answered_by }) : t("assignedTo", { name: row.assigned_name })}</p>}
                  <div className="flex gap-2">
                    {row.status === "pending" && (
                      <Button size="sm" disabled={busy === row.id} onClick={() => void act(row.id, () => (serviceMode ? serviceStep(row.id, "acknowledge") : requestStep(row.id, "acknowledge")))}>
                        <Footprints aria-hidden="true" className="size-4" />
                        {t("onMyWay")}
                      </Button>
                    )}
                    <Button size="sm" variant="outline" disabled={busy === row.id} onClick={() => void act(row.id, () => (serviceMode ? serviceStep(row.id, "resolve") : requestStep(row.id, "resolve")))}>
                      {t("done")}
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 type-section-title text-fg">
          <ClipboardList aria-hidden="true" className="size-5" />
          {t("ordersTitle")}
        </h2>
        {drafts.length === 0 ? (
          <p className="type-body-sm text-fg-secondary">{t("noOrders")}</p>
        ) : (
          <ul className="grid gap-3 sm:grid-cols-2">
            {drafts.map((draft) => (
              <li key={draft.id} className="space-y-3 rounded-card border border-border bg-surface p-4">
                <p className="type-section-title text-fg">{t("table", { code: draft.table_code ?? "—" })}</p>
                <ul className="space-y-1 type-body-sm text-fg">
                  {draft.items.map((item) => (
                    <li key={item.id}>
                      <bdi>{`${Number(item.quantity)} × ${item.item_names?.[language] || item.item_name || "—"}`}</bdi>
                      {(item.modifiers ?? []).some((modifier) => modifier.option_name) && <span className="text-fg-secondary"> ({(item.modifiers ?? []).map((modifier) => modifier.option_name).filter(Boolean).join("، ")})</span>}
                      {item.notes && <span className="text-fg-secondary"> — {item.notes}</span>}
                    </li>
                  ))}
                </ul>
                {draft.note && <p className="rounded-control bg-surface-muted p-2 type-body-sm text-fg">“{draft.note}”</p>}
                {rejecting?.id === draft.id ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <Input aria-label={t("rejectReason")} placeholder={t("rejectReason")} maxLength={200} value={rejecting.reason} onChange={(event) => setRejecting({ id: draft.id, reason: event.target.value })} className="min-w-40 flex-1" />
                    <Button size="sm" variant="destructive" disabled={rejecting.reason.trim().length < 3 || busy === draft.id} onClick={() => void act(draft.id, () => rejectDraft(draft.id, rejecting.reason.trim())).then(() => setRejecting(null))}>
                      {t("reject")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRejecting(null)}>
                      {t("cancel")}
                    </Button>
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" disabled={busy === draft.id} onClick={() => void act(draft.id, () => convertDraft(draft.id, true))}>
                      {t("sendKitchen")}
                    </Button>
                    <Button size="sm" variant="outline" disabled={busy === draft.id} onClick={() => void act(draft.id, () => convertDraft(draft.id, false))}>
                      {t("addToOrder")}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setRejecting({ id: draft.id, reason: "" })}>
                      {t("reject")}
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
