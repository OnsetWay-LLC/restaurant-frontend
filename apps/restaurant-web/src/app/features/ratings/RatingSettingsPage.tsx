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
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  FormField,
  InfoBanner,
  Input,
  PageHeader,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  LeavePageGuard,
} from "../../templates/LeavePageGuard";

import {
  Section as Card,
} from "../menu/menu-ui";

import {
  usePageBranch,
} from "../dining/dining-common";

import {
  usePosErrorToast,
} from "../pos/pos-errors";

import {
  BranchSelect,
} from "../pos/pos-ui";

import {
  RTG,
  settingsProblems,
  useRatingSettings,
  useSaveRatingSettings,
  type RatingSettings,
} from "./ratings-common";

type NumberKey = "tokenValidDays" | "lowThreshold" | "itemLowThreshold" | "fraudMaxAttempts" | "fraudWindowMinutes" | "dispatchDelayMinutes";

type SwitchKey = "enabled" | "autoLinkEnabled" | "alertEnabled" | "dispatchEnabled";

/*
 * ==========================================
 * RATING SETTINGS — /ratings/settings
 * (N4 RTG §2.3)
 * ==========================================
 *
 * Per branch: ratings on/off, how long a link
 * lasts, what counts as low (alerts), the
 * anti-abuse limits and sending the link by
 * message after the visit.
 */
export function RatingSettingsPage() {
  const { t } = useTranslation("restaurant/pos");
  const [branchId, setBranchId] = usePageBranch();
  const query = useRatingSettings(branchId);
  const [dirty, setDirty] = useState(false);

  return (
    <section className="space-y-5">
      <LeavePageGuard when={dirty} />
      <PageHeader title={t("ratings.settings.title")} description={t("ratings.settings.description")} />
      <BranchSelect
        value={branchId}
        onChange={(id) => {
          setBranchId(id);
          setDirty(false);
        }}
      />
      {query.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : query.isError ? (
        <QueryErrorState error={query.error} onRetry={() => void query.refetch()} />
      ) : (
        !query.isPlaceholderData && <SettingsForm key={branchId} branchId={branchId} data={query.data} onDirty={setDirty} />
      )}
    </section>
  );
}

function SettingsForm({ branchId, data, onDirty }: { branchId: string; data: RatingSettings; onDirty: (dirty: boolean) => void }) {
  const { t } = useTranslation("restaurant/pos");
  const canEdit = useCan(RTG.settings);
  const showError = usePosErrorToast();
  const save = useSaveRatingSettings();
  const [before, setBefore] = useState(data);
  const [draft, setDraft] = useState<Record<NumberKey, string>>(() => toDraft(data));
  const [switches, setSwitches] = useState<Pick<RatingSettings, SwitchKey>>(() => pickSwitches(data));
  const values: RatingSettings = { ...switches, ...(Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim() === "" ? NaN : Number(value)])) as Record<NumberKey, number>) };
  const problems = settingsProblems(values);
  const dirty = JSON.stringify(values) !== JSON.stringify({ ...pickSwitches(before), ...pickNumbers(before) });

  const number = (key: NumberKey) => (
    <FormField key={key} id={`rtg-${key}`} label={t(`ratings.settings.fields.${key}`)} description={t(`ratings.settings.hints.${key}`)} error={problems.includes(key) ? t(`ratings.settings.problems.${key}`) : undefined}>
      <Input
        inputMode="numeric"
        dir="ltr"
        disabled={!canEdit}
        value={draft[key]}
        onChange={(event) => {
          setDraft({ ...draft, [key]: event.target.value.replace(/[^\d]/g, "") });
          onDirty(true);
        }}
      />
    </FormField>
  );

  const toggle = (key: SwitchKey) => (
    <label key={key} className="flex items-center justify-between gap-4 rounded-card border border-border p-3 type-body-sm text-fg">
      <span>
        {t(`ratings.settings.fields.${key}`)}
        <span className="block type-caption text-fg-secondary">{t(`ratings.settings.hints.${key}`)}</span>
      </span>
      <Switch
        disabled={!canEdit}
        checked={switches[key]}
        onCheckedChange={(checked) => {
          setSwitches({ ...switches, [key]: checked });
          onDirty(true);
        }}
      />
    </label>
  );

  return (
    <div className="space-y-4">
      {!canEdit && <InfoBanner tone="info" title={t("ratings.settings.readOnly")} />}
      <Card title={t("ratings.settings.general")}>
        {toggle("enabled")}
        {toggle("autoLinkEnabled")}
        <div className="grid gap-4 sm:grid-cols-2">{number("tokenValidDays")}</div>
      </Card>
      <Card title={t("ratings.settings.alerts")}>
        {toggle("alertEnabled")}
        <div className="grid gap-4 sm:grid-cols-2">
          {number("lowThreshold")}
          {number("itemLowThreshold")}
        </div>
      </Card>
      <Card title={t("ratings.settings.abuse")}>
        <div className="grid gap-4 sm:grid-cols-2">
          {number("fraudMaxAttempts")}
          {number("fraudWindowMinutes")}
        </div>
      </Card>
      <Card title={t("ratings.settings.dispatch")} description={t("ratings.settings.dispatchHint")}>
        {toggle("dispatchEnabled")}
        <div className="grid gap-4 sm:grid-cols-2">{number("dispatchDelayMinutes")}</div>
      </Card>
      {canEdit && (
        <div className="flex justify-end">
          <Button
            disabled={!dirty || problems.length > 0 || save.isPending}
            onClick={() =>
              void save
                .mutateAsync({ branchId, values })
                .then((next) => {
                  setBefore(next);
                  setDraft(toDraft(next));
                  setSwitches(pickSwitches(next));
                  onDirty(false);
                  toast.success(t("ratings.settings.saved"));
                })
                .catch(showError)
            }
          >
            {save.isPending ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      )}
    </div>
  );
}

function pickSwitches(data: RatingSettings): Pick<RatingSettings, SwitchKey> {
  return { enabled: data.enabled, autoLinkEnabled: data.autoLinkEnabled, alertEnabled: data.alertEnabled, dispatchEnabled: data.dispatchEnabled };
}

function pickNumbers(data: RatingSettings): Record<NumberKey, number> {
  return {
    tokenValidDays: data.tokenValidDays,
    lowThreshold: data.lowThreshold,
    itemLowThreshold: data.itemLowThreshold,
    fraudMaxAttempts: data.fraudMaxAttempts,
    fraudWindowMinutes: data.fraudWindowMinutes,
    dispatchDelayMinutes: data.dispatchDelayMinutes,
  };
}

function toDraft(data: RatingSettings): Record<NumberKey, string> {
  return Object.fromEntries(Object.entries(pickNumbers(data)).map(([key, value]) => [key, String(value)])) as Record<NumberKey, string>;
}
