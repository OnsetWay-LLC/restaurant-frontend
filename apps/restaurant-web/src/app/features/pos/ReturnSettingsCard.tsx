import {
  useState,
} from "react";

import {
  QueryErrorState,
} from "@onsetway/app-kit";

import {
  useCan,
} from "@onsetway/access-control";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Badge,
  Button,
  CheckboxList,
  FormField,
  InfoBanner,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePosErrorToast,
} from "./pos-errors";

import {
  DISPOSITIONS,
  RET,
  RETURN_REASONS,
  overlappingReasons,
  settingsBody,
  useReturnSettings,
  useSaveReturnSettings,
  type Disposition,
  type ReturnSettings,
} from "./returns-common";

/*
 * N4 RET §1.5: the branch's return rules —
 * put returns back in stock by themselves,
 * what happens by default, which reasons mean
 * waste / no stock change, and whether a cash
 * return may go above what's in the drawer.
 */
export function ReturnSettingsCard({ branchId, onDirty }: { branchId: string; onDirty: (dirty: boolean) => void }) {
  const query = useReturnSettings(branchId);

  if (query.isPending) return <Skeleton className="h-56 w-full" />;
  if (query.isError) return <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />;
  if (!query.data || query.isPlaceholderData) return null;

  return <ReturnSettingsForm key={branchId} branchId={branchId} data={query.data} onDirty={onDirty} />;
}

function ReturnSettingsForm({ branchId, data, onDirty }: { branchId: string; data: ReturnSettings; onDirty: (dirty: boolean) => void }) {
  const { t } = useTranslation("restaurant/pos");
  const canEdit = useCan(RET.settingsManage);
  const showError = usePosErrorToast();
  const save = useSaveReturnSettings();
  const [before, setBefore] = useState(data);
  const [values, setValues] = useState(data);
  const body = settingsBody(before, values);
  const dirty = Object.keys(body).length > 0;
  const overlap = overlappingReasons(values);
  const reasonOptions = [...new Set([...RETURN_REASONS, ...values.wasteReasonCodes, ...values.noneReasonCodes])].map((code) => ({ value: code, label: t(`returns.reasons.${code}`, { defaultValue: code }), disabled: !canEdit }));

  const set = (patch: Partial<ReturnSettings>) => {
    const next = { ...values, ...patch };

    setValues(next);
    onDirty(Object.keys(settingsBody(before, next)).length > 0);
  };

  return (
    <Card title={t("returns.settings.title")} description={t("returns.settings.hint")} aside={values.isDefault ? <Badge variant="neutral">{t("returns.settings.isDefault")}</Badge> : undefined}>
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("returns.settings.autoRestock")}
          <span className="block type-caption text-fg-secondary">{t("returns.settings.autoRestockHint")}</span>
        </span>
        <Switch disabled={!canEdit} checked={values.autoRestock} onCheckedChange={(checked) => set({ autoRestock: checked })} />
      </label>
      <FormField id="ret-default" label={t("returns.settings.default")} description={t("returns.settings.defaultHint")}>
        <Select aria-label={t("returns.settings.default")} dir={i18n.dir()} disabled={!canEdit} value={values.defaultDisposition} onValueChange={(value) => set({ defaultDisposition: value as Disposition })} options={DISPOSITIONS.map((value) => ({ value, label: t(`returns.dispositions.${value}`) }))} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <p className="type-label text-fg">{t("returns.settings.wasteReasons")}</p>
          <p className="type-caption text-fg-secondary">{t("returns.settings.wasteReasonsHint")}</p>
          <CheckboxList aria-label={t("returns.settings.wasteReasons")} options={reasonOptions} value={values.wasteReasonCodes} onValueChange={(next: string[]) => set({ wasteReasonCodes: next })} />
        </div>
        <div className="space-y-2">
          <p className="type-label text-fg">{t("returns.settings.noneReasons")}</p>
          <p className="type-caption text-fg-secondary">{t("returns.settings.noneReasonsHint")}</p>
          <CheckboxList aria-label={t("returns.settings.noneReasons")} options={reasonOptions} value={values.noneReasonCodes} onValueChange={(next: string[]) => set({ noneReasonCodes: next })} />
        </div>
      </div>
      {overlap.length > 0 && <InfoBanner tone="warning" title={t("returns.settings.overlap")} />}
      <label className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
        <span>
          {t("returns.settings.blockCash")}
          <span className="block type-caption text-fg-secondary">{t("returns.settings.blockCashHint")}</span>
        </span>
        <Switch disabled={!canEdit} checked={values.blockCashOverDrawer} onCheckedChange={(checked) => set({ blockCashOverDrawer: checked })} />
      </label>
      {canEdit && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || overlap.length > 0 || save.isPending}
            onClick={() =>
              void save
                .mutateAsync({ branchId, body })
                .then((next) => {
                  setBefore(next);
                  setValues(next);
                  onDirty(false);
                  toast.success(t("settings.saved"));
                })
                .catch(showError)
            }
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </Card>
  );
}
