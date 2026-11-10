import {
  useCallback,
  useEffect,
  useState,
  type ReactNode,
} from "react";

import {
  Delete,
  KeyRound,
  LogIn,
  MonitorSmartphone,
  ShieldAlert,
  Store,
  UserRound,
} from "lucide-react";

import {
  AccessProfileGate,
  RequireAppAccess,
} from "@onsetway/access-control";

import {
  RequireAuth,
  getAuthSession,
  signOut,
  useAuthSession,
} from "@onsetway/auth";

import {
  OnsetwayBrand,
} from "@onsetway/brand";

import {
  AppLanguageSwitcher,
} from "../AppLanguageSwitcher";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  PasswordInput,
  Select,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  listBranches,
  type Branch,
} from "../qr/qr-api";

import {
  countdownText,
  isOperatorExpired,
  parseIntent,
  pinFailure,
  resolveGate,
  secondsUntil,
  withIntent,
  type GateIntent,
  type PinFailure,
} from "./gate-logic";

import {
  latinDigits,
} from "./money";

import {
  dropCurrentSession,
} from "./pin-session";

import {
  listTerminals,
  pinLogin,
  registerTerminal,
} from "./pos-api";

import {
  errorCode,
  errorData,
  errorMessage,
  errorStatus,
} from "./pos-errors";

import type {
  TerminalInfo,
} from "./pos-types";

import {
  expirePinSession,
  forgetDevice,
  saveDevice,
  signInWithAccount,
  signInWithPin,
  usePosDevice,
  type PosOperator,
} from "./terminal-store";

/*
 * ==========================================
 * TERMINAL GATE — who may use this device
 * ==========================================
 *
 * Registered device → the PIN pad straight
 * away (no platform sign-in). Not registered →
 * "set up this device": an owner / manager
 * signs in once, picks the branch and a name,
 * the device token is stored, their account is
 * signed out again → the PIN pad. A manager on
 * their own computer can still work with their
 * account (small link on the PIN pad).
 */
const HOME_HREF = "/apps/pos/";
const PRODUCT_LABEL = "POS";
const CLOCK_TICK_MS = 30_000;

function readIntent(): GateIntent {
  return typeof window === "undefined" ? "none" : parseIntent(window.location.search);
}

export function TerminalGate({ children }: { children: (operator: PosOperator) => ReactNode }) {
  const device = usePosDevice();
  const session = useAuthSession();
  const [intent, setIntentState] = useState<GateIntent>(readIntent);
  const [now, setNow] = useState(() => Date.now());

  /*
   * The intent lives in the address so it
   * survives the trip to the sign-in page.
   */
  const setIntent = useCallback((next: GateIntent) => {
    window.history.replaceState(window.history.state, "", withIntent(window.location.pathname, window.location.search, next) + window.location.hash);
    setIntentState(next);
  }, []);

  /*
   * The 12 h PIN session: checked every 30 s.
   */
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), CLOCK_TICK_MS);

    return () => window.clearInterval(timer);
  }, []);

  const operator = device.operator;
  const expired = isOperatorExpired(operator, now);

  useEffect(() => {
    if (expired) {
      expirePinSession();
    }
  }, [expired]);

  const gate = resolveGate({ deviceToken: device.deviceToken, operator, hasAccountSession: Boolean(session), intent, now });

  switch (gate.screen) {
    case "app":
      return gate.mode === "account" ? <AccountAccess>{children(operator!)}</AccountAccess> : <>{children(operator!)}</>;

    case "sign-in":
      /*
       * The platform sign-in, then back here
       * (?pos=setup / account kept).
       */
      return <RequireAuth>{null}</RequireAuth>;

    case "pin":
      return (
        <PinScreen
          terminal={device.terminal}
          deviceToken={device.deviceToken!}
          notice={device.expired}
          onAccount={() => setIntent("account")}
        />
      );

    case "setup":
      return (
        <GateCard>
          <DeviceSetup onBack={() => setIntent("none")} onDone={() => setIntent("none")} />
        </GateCard>
      );

    case "code":
      return (
        <GateCard>
          <DeviceCode onBack={() => setIntent("none")} onDone={() => setIntent("none")} />
        </GateCard>
      );

    case "account":
      return (
        <AccountAccess>
          <GateCard>
            <AccountPicker onBack={() => setIntent("none")} />
          </GateCard>
        </AccountAccess>
      );

    default:
      return (
        <GateCard>
          <Welcome revoked={device.revoked} onSetup={() => setIntent("setup")} onCode={() => setIntent("code")} onAccount={() => setIntent("account")} />
        </GateCard>
      );
  }
}

/*
 * A manager's own account must still be
 * allowed into the POS (applications[]).
 */
function AccountAccess({ children }: { children: ReactNode }) {
  return (
    <AccessProfileGate homeHref={HOME_HREF} productLabel={PRODUCT_LABEL}>
      <RequireAppAccess app="pos" productLabel={PRODUCT_LABEL} onSignOut={() => void signOut()}>
        {children}
      </RequireAppAccess>
    </AccessProfileGate>
  );
}

/*
 * Full-screen frame for the start screens:
 * the logo, then one card.
 */
function GateCard({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-app-bg px-4 py-8">
      <div className="absolute end-4 top-4">
        <AppLanguageSwitcher app="pos" />
      </div>
      <OnsetwayBrand size="3.5rem" />
      <div className="w-full max-w-md rounded-card border border-border bg-surface p-6 shadow-sm">{children}</div>
    </div>
  );
}

function ScreenHead({ icon, title, hint }: { icon: ReactNode; title: string; hint?: string }) {
  return (
    <div className="flex flex-col items-center gap-3 text-center">
      <span className="flex size-14 items-center justify-center rounded-full bg-brand-soft text-brand-primary">{icon}</span>
      <h1 className="type-page-title text-fg">{title}</h1>
      {hint && <p className="type-body-sm text-fg-secondary">{hint}</p>}
    </div>
  );
}

/*
 * ------------------------------------------
 * Not registered yet
 * ------------------------------------------
 */
function Welcome({ revoked, onSetup, onCode, onAccount }: { revoked: boolean; onSetup: () => void; onCode: () => void; onAccount: () => void }) {
  const { t } = useTranslation("pos/pos");

  return (
    <div className="space-y-5">
      <ScreenHead icon={<MonitorSmartphone aria-hidden="true" className="size-7" />} title={t("gate.welcomeTitle")} hint={t("gate.welcomeHint")} />
      {revoked && <InfoBanner tone="warning" icon={<ShieldAlert className="size-4" />} title={t("gate.revokedTitle")} description={t("gate.revokedHint")} />}
      <Button size="lg" className="w-full rounded-xl" onClick={onSetup}>
        <LogIn aria-hidden="true" className="size-4" />
        {t("gate.setUp")}
      </Button>
      <Button variant="outline" className="w-full rounded-xl" onClick={onCode}>
        <KeyRound aria-hidden="true" className="size-4" />
        {t("gate.haveCode")}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onAccount}>
        <UserRound aria-hidden="true" className="size-4" />
        {t("device.useAccount")}
      </Button>
    </div>
  );
}

/*
 * An owner / manager signed in: register this
 * device (POST /pos/terminals). The token is
 * stored at once; their account then leaves
 * this device.
 */
function DeviceSetup({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useTranslation("pos/pos");
  const session = useAuthSession();
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [branchId, setBranchId] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    let stop = false;

    listBranches()
      .then((rows) => {
        if (stop) return;

        setBranches(rows);
        setBranchId(rows[0]?.id ?? "");
      })
      .catch((error) => !stop && setFailure(errorMessage(error)));

    return () => {
      stop = true;
    };
  }, []);

  const register = async () => {
    if (!branchId || !name.trim() || busy) return;

    setBusy(true);
    setFailure(null);

    try {
      const terminal = await registerTerminal({ branch_id: branchId, name: name.trim() });

      saveDevice(terminal.device_token, { id: terminal.id, name: terminal.name, branch_id: terminal.branch_id ?? branchId, terminal_code: terminal.terminal_code });

      /*
       * Leave the setup intent BEFORE the account
       * leaves: with ?pos=setup and no session the
       * gate would send the person to sign in.
       */
      onDone();
      toast.success(t("gate.registered"));
      await dropCurrentSession();
    } catch (error) {
      setFailure(errorStatus(error) === 403 ? t("gate.noPermission") : errorMessage(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      <ScreenHead icon={<Store aria-hidden="true" className="size-7" />} title={t("gate.setupTitle")} hint={t("gate.setupHint")} />
      {session && <p className="text-center type-caption text-fg-secondary">{t("gate.signedInAs", { name: session.user.fullName })}</p>}
      {failure && <InfoBanner tone="danger" title={failure} />}
      {!branches ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <FormField id="setup-branch" label={t("device.branch")}>
          <Select aria-label={t("device.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
        </FormField>
      )}
      <FormField id="setup-name" label={t("gate.deviceName")} required>
        <Input maxLength={100} value={name} placeholder={t("gate.deviceNameHint")} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => event.key === "Enter" && void register()} />
      </FormField>
      <Button size="lg" className="w-full rounded-xl" isLoading={busy} disabled={!branchId || !name.trim()} onClick={() => void register()}>
        {t("gate.register")}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onBack}>
        {t("common.back")}
      </Button>
    </div>
  );
}

/*
 * A device code from the admin app (shown once
 * there when the terminal was registered).
 */
function DeviceCode({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [token, setToken] = useState("");

  return (
    <div className="space-y-5">
      <ScreenHead icon={<KeyRound aria-hidden="true" className="size-7" />} title={t("gate.codeTitle")} hint={t("gate.codeHint")} />
      <FormField id="device-token" label={t("device.tokenLabel")}>
        <PasswordInput showLabel={t("device.showToken")} hideLabel={t("device.hideToken")} autoComplete="off" value={token} onChange={(event) => setToken(event.target.value)} />
      </FormField>
      <Button
        size="lg"
        className="w-full rounded-xl"
        disabled={token.trim().length < 8}
        onClick={() => {
          saveDevice(token.trim());
          onDone();
        }}
      >
        {t("device.save")}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onBack}>
        {t("common.back")}
      </Button>
    </div>
  );
}

/*
 * ------------------------------------------
 * The PIN pad (registered device)
 * ------------------------------------------
 */
const PAD = ["1", "2", "3", "4", "5", "6", "7", "8", "9"];
const MAX_PIN = 8;

function PinScreen({ terminal, deviceToken, notice, onAccount }: { terminal: TerminalInfo | null; deviceToken: string; notice: boolean; onAccount: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<{ reason: PinFailure; message: string } | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const lockedUntil = failure?.reason.kind === "locked" ? failure.reason.until : null;
  const waitSeconds = lockedUntil ? secondsUntil(lockedUntil, now) : 0;
  const locked = waitSeconds > 0;

  /*
   * ACCOUNT_LOCKED countdown.
   */
  useEffect(() => {
    if (!lockedUntil) return;

    const timer = window.setInterval(() => setNow(Date.now()), 1000);

    return () => window.clearInterval(timer);
  }, [lockedUntil]);

  const submit = useCallback(
    async (value: string) => {
      if (value.length < 4 || busy || locked) return;

      setBusy(true);
      setFailure(null);

      try {
        const result = await pinLogin(deviceToken, value);

        signInWithPin(result);
      } catch (error) {
        const reason = pinFailure(errorCode(error), errorData(error), Date.now());

        setPin("");
        setNow(Date.now());

        /*
         * The device token no longer works
         * (revoked / rotated): set it up again.
         */
        if (reason.kind === "revoked") {
          forgetDevice({ revoked: true });
          return;
        }

        setFailure({ reason, message: errorMessage(error) });
      } finally {
        setBusy(false);
      }
    },
    [busy, locked, deviceToken],
  );

  const press = useCallback((digit: string) => setPin((current) => (current.length < MAX_PIN ? current + digit : current)), []);
  const erase = useCallback(() => setPin((current) => current.slice(0, -1)), []);

  /*
   * A keyboard works too (digits, Backspace,
   * Enter).
   */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;

      const digit = latinDigits(event.key);

      if (/^\d$/.test(digit)) {
        press(digit);
      } else if (event.key === "Backspace") {
        erase();
      } else if (event.key === "Enter") {
        void submit(pin);
      }
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [press, erase, submit, pin]);

  const disabled = busy || locked;

  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center gap-6 bg-app-bg px-4 py-8">
      <div className="absolute end-4 top-4">
        <AppLanguageSwitcher app="pos" />
      </div>
      <OnsetwayBrand size="3.5rem" />

      <div className="w-full max-w-sm space-y-5">
        <div className="space-y-1 text-center">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1 type-caption font-medium text-fg-secondary shadow-sm">
            <MonitorSmartphone aria-hidden="true" className="size-3.5" />
            <bdi>{terminal?.name ?? t("gate.terminalUnknown")}</bdi>
          </p>
          <h1 className="type-page-title text-fg">{t("lock.title")}</h1>
          <p className="type-body-sm text-fg-secondary">{t("gate.pinHint")}</p>
        </div>

        <div className="flex justify-center gap-3" aria-live="polite" aria-label={t("lock.digits", { count: pin.length })}>
          {Array.from({ length: Math.max(4, pin.length) }, (_, index) => (
            <span key={index} className={`size-4 rounded-full border-2 transition-colors ${index < pin.length ? "border-brand-primary bg-brand-primary" : "border-border-strong"}`} />
          ))}
        </div>

        {notice && !failure && <InfoBanner tone="info" title={t("gate.sessionEnded")} />}
        {failure && <PinFailureBanner failure={failure.reason} message={failure.message} waitSeconds={waitSeconds} onAccount={onAccount} />}

        <div dir="ltr" className="grid grid-cols-3 gap-3">
          {PAD.map((digit) => (
            <Button key={digit} variant="outline" size="touch" disabled={disabled} className="h-16 rounded-2xl bg-surface text-2xl shadow-sm" onClick={() => press(digit)}>
              {digit}
            </Button>
          ))}
          <Button variant="ghost" size="touch" disabled={disabled} className="h-16 rounded-2xl" aria-label={t("lock.erase")} onClick={erase}>
            <Delete aria-hidden="true" className="size-6" />
          </Button>
          <Button variant="outline" size="touch" disabled={disabled} className="h-16 rounded-2xl bg-surface text-2xl shadow-sm" onClick={() => press("0")}>
            0
          </Button>
          <Button size="touch" className="h-16 rounded-2xl" aria-label={t("lock.enter")} isLoading={busy} disabled={pin.length < 4 || locked} onClick={() => void submit(pin)}>
            <KeyRound aria-hidden="true" className="size-6" />
          </Button>
        </div>

        <button type="button" onClick={onAccount} className="mx-auto flex min-h-11 items-center gap-1.5 rounded-full px-3 type-body-sm font-medium text-fg-secondary underline-offset-4 hover:text-fg hover:underline">
          <UserRound aria-hidden="true" className="size-4" />
          {t("device.useAccount")}
        </button>
      </div>
    </div>
  );
}

function PinFailureBanner({ failure, message, waitSeconds, onAccount }: { failure: PinFailure; message: string; waitSeconds: number; onAccount: () => void }) {
  const { t } = useTranslation("pos/pos");

  switch (failure.kind) {
    case "locked":
      return waitSeconds > 0 ? <InfoBanner tone="danger" title={t("gate.lockedTitle")} description={t("gate.lockedWait", { time: countdownText(waitSeconds) })} /> : null;
    case "role":
      return (
        <InfoBanner
          tone="warning"
          title={t("gate.roleTitle")}
          description={t("gate.roleHint")}
          action={
            <Button size="sm" variant="outline" onClick={onAccount}>
              {t("device.useAccount")}
            </Button>
          }
        />
      );
    default:
      return <InfoBanner tone="danger" title={message} />;
  }
}

/*
 * ------------------------------------------
 * A manager with their own account
 * ------------------------------------------
 *
 * Their session, a terminal they pick (needs
 * pos.terminal.view).
 */
function AccountPicker({ onBack }: { onBack: () => void }) {
  const { t } = useTranslation("pos/pos");
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [branchId, setBranchId] = useState("");
  const [terminals, setTerminals] = useState<TerminalInfo[] | null>(null);
  const [terminalId, setTerminalId] = useState("");
  const [failure, setFailure] = useState<string | null>(null);

  useEffect(() => {
    listBranches()
      .then((rows) => {
        setBranches(rows);
        setBranchId(rows[0]?.id ?? "");
      })
      .catch((error) => setFailure(errorMessage(error)));
  }, []);

  useEffect(() => {
    if (!branchId) return;

    let stop = false;

    listTerminals(branchId)
      .then((rows) => {
        if (stop) return;

        setTerminals(rows);
        setTerminalId(rows[0]?.id ?? "");
      })
      .catch((error) => !stop && setFailure(errorMessage(error)));

    return () => {
      stop = true;
    };
  }, [branchId]);

  const start = () => {
    const user = getAuthSession()?.user;
    const terminal = terminals?.find((row) => row.id === terminalId);

    if (!user || !terminal) return;

    signInWithAccount({ userId: user.id, fullName: user.fullName, terminal: { ...terminal, branch_id: terminal.branch_id ?? branchId } });
  };

  return (
    <div className="space-y-5">
      <ScreenHead icon={<UserRound aria-hidden="true" className="size-7" />} title={t("device.accountTitle")} hint={t("device.accountHint")} />
      {failure && <InfoBanner tone="danger" title={failure} />}
      {!branches ? (
        <Skeleton className="h-10 w-full" />
      ) : (
        <>
          {branches.length > 1 && (
            <FormField id="pos-branch" label={t("device.branch")}>
              <Select aria-label={t("device.branch")} dir={i18n.dir()} value={branchId} onValueChange={setBranchId} options={branches.map((row) => ({ value: row.id, label: row.name }))} />
            </FormField>
          )}
          <FormField id="pos-terminal" label={t("device.terminal")}>
            <Select aria-label={t("device.terminal")} dir={i18n.dir()} value={terminalId} onValueChange={setTerminalId} placeholder={t("device.noTerminals")} options={(terminals ?? []).map((row) => ({ value: row.id, label: row.name }))} />
          </FormField>
        </>
      )}
      <Button size="lg" className="w-full rounded-xl" disabled={!terminalId} onClick={start}>
        {t("device.start")}
      </Button>
      <Button variant="ghost" className="w-full" onClick={onBack}>
        {t("common.back")}
      </Button>
    </div>
  );
}
