import {
  useState,
  type ReactNode,
} from "react";

import {
  Check,
  Copy,
} from "lucide-react";

import {
  toApiError,
} from "@onsetway/api-client";

import {
  formatDay,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Collapsible,
  ConfirmDialog,
  FormField,
  InfoBanner,
  Input,
  SectionCard,
  StatusBadge,
  toast,
} from "@onsetway/ui";

import {
  SA_STEPS,
  otpProblem,
  outcomeTone,
  saStepFromNext,
  type ComplianceResult,
} from "./ein-settings";

import {
  useComplianceChecks,
  useComplianceCsid,
  useGenerateCsr,
  useProductionCsid,
  type CsidResult,
  type CsrResult,
} from "./ein.api";

/*
 * ==========================================
 * SAUDI ARABIA — CONNECTING TO FATOORA (EIN §3.6)
 * ==========================================
 *
 * Four steps in order: device key + CSR, the
 * compliance certificate with the OTP from the
 * Fatoora portal, the sample checks, then the
 * production certificate. After that, turn
 * e-invoicing on above. The server's next_step
 * moves the highlight; no key ever comes back.
 */
function Step({ index, current, title, done, children }: { index: number; current: number; title: string; done: boolean; children: ReactNode }) {
  const active = index === current;

  return (
    <li className={`rounded-card border p-4 ${active ? "border-brand-primary/50 bg-brand-primary/5" : "border-border"}`}>
      <div className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className={`flex size-7 shrink-0 items-center justify-center rounded-full type-caption font-semibold ${done ? "bg-success text-white" : active ? "bg-brand-primary text-white" : "bg-surface-muted text-fg-secondary"}`}
        >
          {done ? <Check className="size-4" /> : index + 1}
        </span>
        <p className="type-body-sm font-semibold text-fg">{title}</p>
      </div>
      <div className="mt-3 space-y-3 ps-10">{children}</div>
    </li>
  );
}

export function SaOnboarding({ canConfigure }: { canConfigure: boolean }) {
  const { t } = useTranslation("restaurant/tax");
  const showError = useErrorToast();
  const generate = useGenerateCsr();
  const compliance = useComplianceCsid();
  const checks = useComplianceChecks();
  const production = useProductionCsid();
  const [current, setCurrent] = useState(0);
  const [done, setDone] = useState<Record<number, boolean>>({});
  const [csr, setCsr] = useState<CsrResult | null>(null);
  const [csid, setCsid] = useState<CsidResult | null>(null);
  const [result, setResult] = useState<ComplianceResult | null>(null);
  const [prod, setProd] = useState<CsidResult | null>(null);
  const [otp, setOtp] = useState("");
  const [otpTried, setOtpTried] = useState(false);
  const [confirmForce, setConfirmForce] = useState(false);
  const locale = i18n.resolvedLanguage ?? "en";

  const advance = (index: number, next: unknown) => {
    setDone((current) => ({ ...current, [index]: true }));
    setCurrent(saStepFromNext(next) ?? Math.min(index + 1, SA_STEPS.length - 1));
  };

  const runGenerate = async (force: boolean) => {
    try {
      const reply = await generate.mutateAsync(force);

      setCsr(reply);
      advance(0, reply.next_step);
      toast.success(t("einSettings.sa.csrDone"));
    } catch (error) {
      if (!force && toApiError(error).code === "SA_KEY_EXISTS") {
        setConfirmForce(true);

        return;
      }

      showError(error);
    }
  };

  const otpError = otpProblem(otp);
  const csrText = csr?.csr_pem ?? csr?.csr_base64 ?? "";
  const validTo = (value: string | null | undefined) => (value ? (value.length > 10 ? formatDateTime(value, locale) : formatDay(value, locale)) : null);

  return (
    <SectionCard title={t("einSettings.sa.title")}>
      <p className="mb-4 type-body-sm text-fg-secondary">{t("einSettings.sa.hint")}</p>
      {!canConfigure && <InfoBanner tone="neutral" className="mb-4" title={t("einSettings.sa.readOnly")} />}
      <ol className="space-y-3">
        <Step index={0} current={current} done={Boolean(done[0])} title={t("einSettings.sa.steps.csr")}>
          <p className="type-body-sm text-fg-secondary">{t("einSettings.sa.csrHint")}</p>
          {csr && (
            <div className="space-y-2">
              <StatusBadge status={csr.private_key_stored === false ? "warning" : "success"}>{t(csr.private_key_stored === false ? "einSettings.sa.keyNotStored" : "einSettings.sa.keyStored")}</StatusBadge>
              {csrText && (
                <Collapsible title={t("einSettings.sa.csr")}>
                  <div className="mb-2 flex justify-end">
                    <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard?.writeText(csrText).then(() => toast.success(t("einDocs.copied")))}>
                      <Copy aria-hidden="true" className="size-4" />
                      {t("einDocs.copy")}
                    </Button>
                  </div>
                  <pre dir="ltr" className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded-control bg-surface-muted p-3 type-caption text-fg">{csrText}</pre>
                </Collapsible>
              )}
            </div>
          )}
          {canConfigure && (
            <Button size="sm" variant={current === 0 ? "primary" : "outline"} isLoading={generate.isPending} onClick={() => void runGenerate(false)}>
              {t("einSettings.sa.generate")}
            </Button>
          )}
        </Step>
        <Step index={1} current={current} done={Boolean(done[1])} title={t("einSettings.sa.steps.compliance")}>
          <p className="type-body-sm text-fg-secondary">{t("einSettings.sa.otpHint")}</p>
          {canConfigure && (
            <form
              className="flex flex-col gap-3 sm:flex-row sm:items-end"
              onSubmit={(event) => {
                event.preventDefault();
                setOtpTried(true);

                if (otpError) return;

                void compliance
                  .mutateAsync(otp)
                  .then((reply) => {
                    setCsid(reply);
                    setOtp("");
                    setOtpTried(false);
                    advance(1, reply.next_step);
                    toast.success(t("einSettings.sa.csidDone"));
                  })
                  .catch(showError);
              }}
            >
              <FormField id="sa-otp" label={t("einSettings.sa.otp")} error={otpTried && otpError ? t(otpError) : undefined} className="sm:w-48">
                <Input id="sa-otp" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp} onChange={(event) => setOtp(event.target.value.replace(/\D/g, ""))} />
              </FormField>
              <Button type="submit" size="sm" variant={current === 1 ? "primary" : "outline"} isLoading={compliance.isPending}>{t("einSettings.sa.sendOtp")}</Button>
            </form>
          )}
          {csid && (
            <div className="space-y-1 type-body-sm text-fg">
              {csid.disposition_message && <p><bdi>{csid.disposition_message}</bdi></p>}
              {csid.certificate_valid_to && <p className="text-fg-secondary">{t("einSettings.sa.validTo", { date: validTo(csid.certificate_valid_to) })}</p>}
            </div>
          )}
        </Step>
        <Step index={2} current={current} done={Boolean(done[2] && result?.passed)} title={t("einSettings.sa.steps.checks")}>
          <p className="type-body-sm text-fg-secondary">{t("einSettings.sa.checksHint")}</p>
          {canConfigure && (
            <Button
              size="sm"
              variant={current === 2 ? "primary" : "outline"}
              isLoading={checks.isPending}
              onClick={() => {
                void checks
                  .mutateAsync()
                  .then((reply) => {
                    setResult(reply);

                    if (reply.passed) advance(2, reply.next_step);
                    else setDone((now) => ({ ...now, 2: true }));

                    toast[reply.passed ? "success" : "error"](t(reply.passed ? "einSettings.sa.checksPassed" : "einSettings.sa.checksFailed"));
                  })
                  .catch(showError);
              }}
            >
              {t("einSettings.sa.runChecks")}
            </Button>
          )}
          {result && (
            <div className="space-y-2">
              <StatusBadge status={result.passed ? "success" : "error"}>{t(result.passed ? "einSettings.sa.checksPassed" : "einSettings.sa.checksFailed")}</StatusBadge>
              <ul className="space-y-2">
                {(result.results ?? []).map((row, index) => (
                  <li key={index} className="rounded-control border border-border p-2 type-body-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <bdi className="font-medium text-fg">{row.label}</bdi>
                      <StatusBadge status={outcomeTone(row.outcome)}>{t(`einSettings.sa.outcome.${outcomeTone(row.outcome)}`)}</StatusBadge>
                    </div>
                    {(row.messages ?? []).length > 0 && (
                      <ul className="mt-1 list-disc ps-5 type-caption text-fg-secondary">
                        {(row.messages ?? []).map((message, line) => <li key={line}><bdi>{message}</bdi></li>)}
                      </ul>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Step>
        <Step index={3} current={current} done={Boolean(done[3])} title={t("einSettings.sa.steps.production")}>
          <p className="type-body-sm text-fg-secondary">{t("einSettings.sa.productionHint")}</p>
          {canConfigure && (
            <Button
              size="sm"
              variant={current === 3 ? "primary" : "outline"}
              isLoading={production.isPending}
              onClick={() => {
                void production
                  .mutateAsync()
                  .then((reply) => {
                    setProd(reply);
                    advance(3, reply.next_step);
                    toast.success(t("einSettings.sa.productionDone"));
                  })
                  .catch(showError);
              }}
            >
              {t("einSettings.sa.getProduction")}
            </Button>
          )}
          {prod?.certificate_valid_to && <p className="type-body-sm text-fg-secondary">{t("einSettings.sa.validTo", { date: validTo(prod.certificate_valid_to) })}</p>}
        </Step>
        <Step index={4} current={current} done={false} title={t("einSettings.sa.steps.enable")}>
          <p className="type-body-sm text-fg-secondary">{t("einSettings.sa.enableHint")}</p>
        </Step>
      </ol>
      <ConfirmDialog
        open={confirmForce}
        onOpenChange={setConfirmForce}
        title={t("einSettings.sa.forceTitle")}
        description={t("einSettings.sa.forceHint")}
        cancelLabel={t("einSettings.cancel")}
        confirmLabel={t("einSettings.sa.forceConfirm")}
        confirmVariant="destructive"
        onConfirm={async () => {
          setConfirmForce(false);
          await runGenerate(true);
        }}
      />
    </SectionCard>
  );
}
