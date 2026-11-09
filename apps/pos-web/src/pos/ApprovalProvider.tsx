import {
  useCallback,
  useState,
  type ReactNode,
} from "react";

import {
  ShieldCheck,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Sheet,
  SheetBody,
  SheetContent,
  SheetFooter,
} from "@onsetway/ui";

import {
  ApprovalContext,
} from "./approval-context";

import {
  approvePin,
  type Approval,
} from "./pos-api";

import {
  errorMessage,
} from "./pos-errors";

import {
  isPinShape,
} from "./pos-logic";

import {
  getPosDevice,
} from "./terminal-store";

import {
  latinDigits,
} from "./money";

interface Pending {
  permission: string;
  error?: string;
  resolve: (approval: Approval | null) => void;
}

/*
 * ==========================================
 * MANAGER APPROVAL DIALOG
 * ==========================================
 *
 * PIN: checked first with POST
 * /pos/auth/approve (needs the device token)
 * so a typo is caught here. Remote code: sent
 * straight with the action — a pre-check
 * would use the code up (§1.2).
 */
export function ApprovalProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation("pos/pos");
  const [pending, setPending] = useState<Pending | null>(null);
  const [mode, setMode] = useState<"pin" | "remote">("pin");
  const [code, setCode] = useState("");
  const [checking, setChecking] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  const ask = useCallback(
    (permission: string, error?: string) =>
      new Promise<Approval | null>((resolve) => {
        setCode("");
        setLocalError(null);
        setPending({ permission, error, resolve });
      }),
    [],
  );

  const finish = (approval: Approval | null) => {
    pending?.resolve(approval);
    setPending(null);
    setCode("");
  };

  const confirm = async () => {
    if (!pending) return;

    const value = latinDigits(code.trim());

    if (!isPinShape(value) || (mode === "remote" && value.length !== 8)) {
      setLocalError(t(mode === "remote" ? "approval.remoteInvalid" : "approval.pinInvalid"));
      return;
    }

    const deviceToken = getPosDevice().deviceToken;

    if (mode === "remote" || !deviceToken) {
      finish({ approver_pin: value });
      return;
    }

    setChecking(true);
    setLocalError(null);

    try {
      const result = await approvePin(deviceToken, value, pending.permission);

      finish({ approver_pin: value, approver_user_id: result.approver_user_id });
    } catch (error) {
      setLocalError(errorMessage(error));
    } finally {
      setChecking(false);
    }
  };

  const shownError = localError ?? pending?.error ?? null;

  return (
    <ApprovalContext.Provider value={ask}>
      {children}
      <Sheet open={pending !== null} onOpenChange={(open) => !open && finish(null)}>
        <SheetContent size="sm" title={t("approval.title")} description={pending ? t(`approval.why.${pending.permission.replace(/[.-]/g, "_")}`) : undefined} closeLabel={t("common.close")}>
          <SheetBody className="space-y-4">
            <SegmentedControl aria-label={t("approval.title")}
              dir={i18n.dir()}
              value={mode}
              onValueChange={(value) => {
                setMode(value as "pin" | "remote");
                setLocalError(null);
              }}
              options={[
                { value: "pin", label: t("approval.pin") },
                { value: "remote", label: t("approval.remote") },
              ]}
            />
            {shownError && <InfoBanner tone="danger" title={shownError} />}
            <FormField id="approval-code" label={mode === "pin" ? t("approval.pinLabel") : t("approval.remoteLabel")} description={mode === "remote" ? t("approval.remoteHint") : undefined}>
              <Input
                type="password"
                inputMode="numeric"
                autoComplete="off"
                autoFocus
                maxLength={8}
                value={code}
                onChange={(event) => setCode(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && void confirm()}
                className="text-center text-2xl tracking-[0.5em]"
              />
            </FormField>
          </SheetBody>
          <SheetFooter>
            <Button variant="ghost" onClick={() => finish(null)}>
              {t("common.cancel")}
            </Button>
            <Button isLoading={checking} onClick={() => void confirm()}>
              <ShieldCheck aria-hidden="true" className="size-4" />
              {t("approval.approve")}
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>
    </ApprovalContext.Provider>
  );
}
