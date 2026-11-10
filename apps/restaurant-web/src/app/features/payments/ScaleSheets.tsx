import {
  useState,
} from "react";

import {
  useErrorToast,
} from "@onsetway/app-kit";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  FormField,
  InfoBanner,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
  toast,
} from "@onsetway/ui";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  useTerminals,
} from "../pos/pos-common";

import {
  useManualReading,
  useSaveScale,
  useScaleCommand,
} from "./payments-api";

import {
  SCALE_PROTOCOLS,
  WEIGHT_UNITS,
  cleanAmount,
  makeCode,
  manualReadingProblems,
  scaleBody,
  scaleProblems,
  scaleValues,
  weightProblem,
  type ScaleField,
  type ScaleValues,
} from "./payments.logic";

import type {
  Scale,
  ScaleProtocol,
  WeightUnit,
} from "./payments-types";

import {
  BranchSelect,
} from "./payments-ui";

const randomTail = () => Math.random().toString(36).slice(2, 7);

export function ScaleSheet({
  scale,
  initialBranch,
  onSaved,
  onClose,
}: {
  scale: Scale | null;
  initialBranch: string;
  onSaved?: (scale: Scale) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useSaveScale();
  const [values, setValues] = useState<ScaleValues>(() => scaleValues(scale, initialBranch));
  const [tail] = useState(randomTail);
  const [tried, setTried] = useState(false);
  const terminals = useTerminals({ branch_id: values.branch_id || undefined, limit: 100 });
  const problems = scaleProblems(values);
  const set = (patch: Partial<ScaleValues>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: ScaleField) => (tried && problems[key] ? t(problems[key] ?? "") : undefined);
  const terminalRows = (terminals.data?.items ?? []).filter((row) => row.branch_id === values.branch_id || row.id === values.terminal_id);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t(scale ? "scales.edit" : "scales.add")}
      description={t("scales.addHint")}
      submitLabel={t(scale ? "common.save" : "scales.create")}
      isSubmitting={save.isPending}
      isDirty={JSON.stringify(values) !== JSON.stringify(scaleValues(scale, initialBranch))}
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          const saved = await save.mutateAsync({ id: scale?.id, body: scaleBody(values, scale, makeCode(values.name, tail, "scale")) });

          toast.success(t("scales.saved"));
          onClose();
          if (saved) onSaved?.(saved);
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="scl-name" label={t("scales.name")} required error={error("name")}>
        <Input id="scl-name" maxLength={100} value={values.name} onChange={(event) => set({ name: event.target.value })} />
      </FormField>
      <FormField id="scl-branch" label={t("common.branch")} required error={error("branch_id")} description={scale ? t("scales.branchLocked") : undefined}>
        {scale ? <Input id="scl-branch" disabled value={t("scales.branchFixed")} readOnly /> : <BranchSelect value={values.branch_id} onChange={(id) => set({ branch_id: id, terminal_id: "" })} invalid={Boolean(error("branch_id"))} />}
      </FormField>
      <FormField id="scl-terminal" label={t("scales.terminal")} description={t("scales.terminalHint")}>
        <Select
          aria-label={t("scales.terminal")}
          dir={i18n.dir()}
          value={values.terminal_id || "none"}
          disabled={!values.branch_id}
          onValueChange={(value) => set({ terminal_id: value === "none" ? "" : value })}
          options={[{ value: "none", label: t("scales.noTerminal") }, ...terminalRows.map((row) => ({ value: row.id, label: row.name }))]}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="scl-protocol" label={t("scales.protocol")} description={t("scales.protocolHint")}>
          <Select aria-label={t("scales.protocol")} dir={i18n.dir()} value={values.protocol} onValueChange={(value) => set({ protocol: value as ScaleProtocol })} options={SCALE_PROTOCOLS.map((value) => ({ value, label: t(`scales.protocols.${value}`) }))} />
        </FormField>
        <FormField id="scl-unit" label={t("scales.unit")}>
          <Select aria-label={t("scales.unit")} dir={i18n.dir()} value={values.unit} onValueChange={(value) => set({ unit: value as WeightUnit })} options={WEIGHT_UNITS.map((value) => ({ value, label: t(`scales.units.${value}`) }))} />
        </FormField>
      </div>
      {(values.protocol === "custom_regex" || values.protocol === "json" || values.protocol_config) && (
        <FormField id="scl-config" label={t("scales.protocolConfig")} description={t(values.protocol === "custom_regex" ? "scales.regexHint" : "scales.protocolConfigHint")} required={values.protocol === "custom_regex"} error={error("protocol_config")}>
          <Textarea id="scl-config" dir="ltr" rows={3} spellCheck={false} className="font-mono text-xs" placeholder={values.protocol === "custom_regex" ? "{\n  \"pattern\": \"(?<weight>[0-9.]+)\\\\s*(?<unit>kg|g)\"\n}" : "{ }"} value={values.protocol_config} onChange={(event) => set({ protocol_config: event.target.value })} />
        </FormField>
      )}
      <div className="grid gap-4 sm:grid-cols-3">
        <FormField id="scl-decimals" label={t("scales.decimals")} error={error("decimals")}>
          <Input id="scl-decimals" inputMode="numeric" dir="ltr" placeholder="3" value={values.decimals} onChange={(event) => set({ decimals: event.target.value.replace(/\D/g, "").slice(0, 1) })} />
        </FormField>
        <FormField id="scl-capacity" label={t("scales.capacity")} error={error("capacity")}>
          <Input id="scl-capacity" inputMode="decimal" dir="ltr" placeholder="15" value={values.capacity} onChange={(event) => set({ capacity: event.target.value })} />
        </FormField>
        <FormField id="scl-age" label={t("scales.maxAge")} description={t("scales.maxAgeHint")} error={error("max_age_seconds")}>
          <Input id="scl-age" inputMode="numeric" dir="ltr" placeholder="10" value={values.max_age_seconds} onChange={(event) => set({ max_age_seconds: event.target.value.replace(/\D/g, "").slice(0, 4) })} />
        </FormField>
      </div>
      <label className="flex items-start gap-2 type-body-sm text-fg">
        <Switch checked={values.stable_required} onCheckedChange={(value) => set({ stable_required: value })} />
        <span>
          {t("scales.stableRequired")}
          <span className="block type-caption text-fg-secondary">{t("scales.stableRequiredHint")}</span>
        </span>
      </label>
    </FormSheet>
  );
}

export function TareSheet({
  scale,
  onClose,
}: {
  scale: Scale;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const command = useScaleCommand();
  const [mode, setMode] = useState<"preset" | "device">("preset");
  const [value, setValue] = useState("");
  const [tried, setTried] = useState(false);
  const problem = mode === "preset" ? weightProblem(value) : null;

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("scales.tare")}
      description={t("scales.tareHint")}
      submitLabel={t("scales.tare")}
      isSubmitting={command.isPending}
      isDirty={Boolean(value)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (problem) return;

        try {
          await command.mutateAsync({ id: scale.id, action: "tare", body: mode === "preset" ? { mode, value: cleanAmount(value) } : { mode } });
          toast.success(t(mode === "preset" ? "scales.tareSet" : "scales.commandSent"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <FormField id="tare-mode" label={t("scales.tareMode")}>
        <SegmentedControl aria-label={t("scales.tareMode")} dir={i18n.dir()} value={mode} onValueChange={(next) => setMode(next as "preset" | "device")} options={[{ value: "preset", label: t("scales.tareModes.preset"), description: t("scales.tareModes.presetHint") }, { value: "device", label: t("scales.tareModes.device"), description: t("scales.tareModes.deviceHint") }]} />
      </FormField>
      {mode === "preset" ? (
        <FormField id="tare-value" label={t("scales.tareValue", { unit: t(`scales.units.${scale.unit}`, { defaultValue: scale.unit }) })} required error={tried && problem ? t(problem) : undefined}>
          <Input id="tare-value" inputMode="decimal" dir="ltr" placeholder="0.200" value={value} onChange={(event) => setValue(event.target.value)} />
        </FormField>
      ) : (
        <InfoBanner tone="info" title={t("scales.deviceTareHint")} />
      )}
    </FormSheet>
  );
}

export function ManualReadingSheet({
  scale,
  onClose,
}: {
  scale: Scale;
  onClose: () => void;
}) {
  const { t } = useTranslation("restaurant/payments");
  const showError = useErrorToast();
  const save = useManualReading();
  const [values, setValues] = useState({ weight: "", tare: "", reason: "", unit: scale.unit as string });
  const [tried, setTried] = useState(false);
  const problems = manualReadingProblems(values);
  const set = (patch: Partial<typeof values>) => setValues((current) => ({ ...current, ...patch }));
  const error = (key: keyof typeof problems) => (tried && problems[key] ? t(problems[key] ?? "", { min: 3, max: 250 }) : undefined);

  return (
    <FormSheet
      open
      onOpenChange={onClose}
      title={t("scales.manualReading")}
      description={t("scales.manualReadingHint")}
      submitLabel={t("common.save")}
      isSubmitting={save.isPending}
      isDirty={Boolean(values.weight || values.tare || values.reason)}
      size="sm"
      onSubmit={async () => {
        setTried(true);

        if (Object.keys(problems).length) return;

        try {
          await save.mutateAsync({
            id: scale.id,
            body: { weight: cleanAmount(values.weight), unit: values.unit, ...(values.tare ? { tare: cleanAmount(values.tare) } : {}), reason: values.reason.trim() },
          });
          toast.success(t("scales.manualSaved"));
          onClose();
        } catch (failure) {
          showError(failure);
        }
      }}
    >
      <InfoBanner tone="warning" title={t("scales.manualAudit")} />
      <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
        <FormField id="man-weight" label={t("scales.weight")} required error={error("weight")}>
          <Input id="man-weight" inputMode="decimal" dir="ltr" value={values.weight} onChange={(event) => set({ weight: event.target.value })} />
        </FormField>
        <FormField id="man-unit" label={t("scales.unit")}>
          <Select aria-label={t("scales.unit")} dir={i18n.dir()} value={values.unit} onValueChange={(unit) => set({ unit })} options={WEIGHT_UNITS.map((value) => ({ value, label: t(`scales.units.${value}`) }))} />
        </FormField>
      </div>
      <FormField id="man-tare" label={t("scales.tareOptional")} error={error("tare")}>
        <Input id="man-tare" inputMode="decimal" dir="ltr" value={values.tare} onChange={(event) => set({ tare: event.target.value })} />
      </FormField>
      <FormField id="man-reason" label={t("common.reason")} required error={error("reason")}>
        <Textarea id="man-reason" rows={2} maxLength={250} value={values.reason} onChange={(event) => set({ reason: event.target.value })} />
      </FormField>
    </FormSheet>
  );
}
