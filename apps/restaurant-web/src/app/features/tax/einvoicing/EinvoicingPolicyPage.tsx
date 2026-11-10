import {
  useState,
} from "react";

import {
  Archive,
  Plus,
  RefreshCcw,
  Trash2,
} from "lucide-react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  QueryErrorState,
  useErrorToast,
} from "@onsetway/app-kit";

import {
  formatDateTime,
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  IconButton,
  InfoBanner,
  Input,
  PageHeader,
  SectionCard,
  Skeleton,
  toast,
} from "@onsetway/ui";

import {
  useCountryName,
} from "../components/use-country-name";

import {
  EIN,
  durationParts,
  hasPolicyProblems,
  policyBody,
  policyProblems,
  policyValues,
  retrySchedule,
  type EinPolicy,
  type PolicyValues,
} from "./einvoicing-logic";

import {
  useEinPolicy,
  useSaveEinPolicy,
} from "./einvoicing.queries";

/*
 * ==========================================
 * E-INVOICING POLICY — /tax/einvoicing/policy
 * ==========================================
 *
 * W6 §1.1: how long to wait between tries when
 * the tax authority doesn't answer (doubling
 * from the base up to the max), and how many
 * years accepted invoices are kept — with a
 * different number per country if needed.
 */
function useDuration() {
  const { t } = useTranslation("restaurant/tax");

  return (seconds: number) => {
    const { value, unit } = durationParts(seconds);

    return t(`einvoicing.units.${unit}`, { count: value });
  };
}

function PolicyForm({ policy }: { policy: EinPolicy }) {
  const { t } = useTranslation("restaurant/tax");
  const canConfigure = useCan(EIN.settingsConfigure);
  const save = useSaveEinPolicy();
  const showError = useErrorToast();
  const duration = useDuration();
  const countryName = useCountryName();
  const [values, setValues] = useState<PolicyValues>(() => policyValues(policy));
  const [tried, setTried] = useState(false);
  const problems = policyProblems(values);
  const body = policyBody(policy, values);
  const dirty = Object.keys(body).length > 0;
  const schedule = retrySchedule(Number(values.base), Number(values.max));
  const locale = i18n.resolvedLanguage ?? "en";
  const set = (patch: Partial<PolicyValues>) => setValues((current) => ({ ...current, ...patch }));
  const setCountry = (index: number, patch: Partial<PolicyValues["countries"][number]>) =>
    set({ countries: values.countries.map((row, at) => (at === index ? { ...row, ...patch } : row)) });

  return (
    <div className="space-y-5">
      {!canConfigure && <InfoBanner tone="neutral" title={t("einvoicing.policy.readOnly")} />}
      <SectionCard title={t("einvoicing.policy.retryTitle")} icon={<RefreshCcw />}>
        <div className="space-y-4">
          <p className="type-body-sm text-fg-secondary">{t("einvoicing.policy.retryHint")}</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField id="ein-base" label={t("einvoicing.policy.base")} description={t("einvoicing.policy.baseHint")} required error={tried && problems.base ? t(problems.base) : undefined}>
              <Input id="ein-base" inputMode="numeric" dir="ltr" disabled={!canConfigure} value={values.base} onChange={(event) => set({ base: event.target.value.replace(/\D/g, "") })} />
            </FormField>
            <FormField id="ein-max" label={t("einvoicing.policy.max")} description={t("einvoicing.policy.maxHint")} required error={tried && problems.max ? t(problems.max) : undefined}>
              <Input id="ein-max" inputMode="numeric" dir="ltr" disabled={!canConfigure} value={values.max} onChange={(event) => set({ max: event.target.value.replace(/\D/g, "") })} />
            </FormField>
          </div>
          {schedule.length > 0 && !problems.base && !problems.max && (
            <p className="type-caption text-fg-secondary">
              {t("einvoicing.policy.schedule")}: <bdi>{schedule.map(duration).join(i18n.dir() === "rtl" ? " ← " : " → ")}</bdi>
            </p>
          )}
        </div>
      </SectionCard>

      <SectionCard title={t("einvoicing.policy.retentionTitle")} icon={<Archive />}>
        <div className="space-y-4">
          <FormField id="ein-years" label={t("einvoicing.policy.years")} description={t("einvoicing.policy.yearsHint")} required error={tried && problems.years ? t(problems.years) : undefined}>
            <Input id="ein-years" inputMode="numeric" dir="ltr" className="sm:max-w-40" disabled={!canConfigure} value={values.years} onChange={(event) => set({ years: event.target.value.replace(/\D/g, "") })} />
          </FormField>
          <div className="space-y-2">
            <p className="type-label font-semibold text-fg">{t("einvoicing.policy.byCountry")}</p>
            <p className="type-caption text-fg-secondary">{t("einvoicing.policy.byCountryHint")}</p>
            {values.countries.length === 0 && <p className="type-body-sm text-fg-muted">{t("einvoicing.policy.noCountries")}</p>}
            <ul className="space-y-2">
              {values.countries.map((row, index) => {
                const problem = tried ? problems.countries?.[index] : undefined;

                return (
                  <li key={index} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Input
                        aria-label={t("einvoicing.policy.country")}
                        dir="ltr"
                        maxLength={2}
                        className="w-20 uppercase"
                        disabled={!canConfigure}
                        value={row.code}
                        onChange={(event) => setCountry(index, { code: event.target.value.toUpperCase().replace(/[^A-Z]/g, "") })}
                      />
                      <span className="min-w-24 type-body-sm text-fg-secondary">{/^[A-Z]{2}$/.test(row.code) ? countryName(row.code) : ""}</span>
                      <Input
                        aria-label={t("einvoicing.policy.countryYears")}
                        inputMode="numeric"
                        dir="ltr"
                        className="w-24"
                        disabled={!canConfigure}
                        value={row.years}
                        onChange={(event) => setCountry(index, { years: event.target.value.replace(/\D/g, "") })}
                      />
                      <span className="type-body-sm text-fg-secondary">{t("einvoicing.policy.yearsUnit")}</span>
                      {canConfigure && (
                        <IconButton variant="ghost" aria-label={t("einvoicing.policy.removeCountry")} icon={<Trash2 />} onClick={() => set({ countries: values.countries.filter((_, at) => at !== index) })} />
                      )}
                    </div>
                    {problem && <p className="type-caption text-danger">{t(problem)}</p>}
                  </li>
                );
              })}
            </ul>
            {canConfigure && (
              <Button size="sm" variant="ghost" onClick={() => set({ countries: [...values.countries, { code: "", years: values.years }] })}>
                <Plus aria-hidden="true" className="size-4" />
                {t("einvoicing.policy.addCountry")}
              </Button>
            )}
          </div>
        </div>
      </SectionCard>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="type-caption text-fg-muted">{policy.updated_at ? t("einvoicing.policy.updatedAt", { time: formatDateTime(policy.updated_at, locale) }) : t("einvoicing.policy.defaults")}</p>
        {canConfigure && (
          <Button
            disabled={!dirty}
            isLoading={save.isPending}
            onClick={() => {
              setTried(true);

              if (hasPolicyProblems(problems)) return;

              save
                .mutateAsync(body)
                .then((next) => {
                  setValues(policyValues(next));
                  setTried(false);
                  toast.success(t("einvoicing.policy.saved"));
                })
                .catch(showError);
            }}
          >
            {t("einvoicing.save")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function EinvoicingPolicyPage() {
  const { t } = useTranslation("restaurant/tax");
  const query = useEinPolicy();

  return (
    <section className="mx-auto max-w-4xl space-y-5">
      <PageHeader title={t("einvoicing.policy.title")} description={t("einvoicing.policy.description")} />
      {query.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        <PolicyForm key={query.data.updated_at ?? "default"} policy={query.data} />
      )}
    </section>
  );
}
