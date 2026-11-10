import {
  useState,
} from "react";

import {
  useCan,
} from "@onsetway/access-control";

import {
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  Checkbox,
  FormField,
  InfoBanner,
  Switch,
  Textarea,
} from "@onsetway/ui";

import {
  useBranchContext,
} from "../../branch/branch-context";

import {
  FormSheet,
} from "../../templates/FormSheet";

import {
  formBody,
  formValues,
  type FieldSpec,
} from "../production/kit/form-logic";

import {
  FieldsGrid,
  Pill,
  QueryBlock,
  RowsTable,
  SpecSheet,
  TabbedPage,
} from "../production/kit/kit";

import {
  useBranchName,
  useRun,
} from "../production/kit/hooks";

import {
  Q,
  QLT,
  qlt,
  type SegregationRule,
} from "./qlt-common";

import {
  segregationReasonNeeded,
} from "./qlt-logic";

const KEYS = [
  ["variance_review_threshold_pct", "number"],
  ["waste_repeat_count", "int"],
  ["waste_repeat_days", "int"],
  ["complaint_pattern_count", "int"],
  ["complaint_pattern_days", "int"],
  ["compliance_alert_threshold", "number"],
  ["compliance_alert_window", "int"],
  ["compliance_default_tolerance_pct", "number"],
  ["haccp_overdue_grace_minutes", "int"],
] as const;

function GeneralTab() {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.settingsConfigure);
  const query = qlt.useAreaQuery<Record<string, unknown>>(["settings"], `${Q}/settings`);
  const send = qlt.useAreaSend();
  const run = useRun();
  const specs: FieldSpec[] = KEYS.map(([key, kind]) => ({ key, label: t(`settings.fields.${key}`), hint: t(`settings.hints.${key}`), kind, min: 0 }));
  const initial = formValues(specs, query.data);
  const [values, setValues] = useState<Record<string, string> | null>(null);
  const current = values ?? initial;
  const body = formBody(specs, current, initial);

  return (
    <QueryBlock
      query={query}
      rows={query.data ? [query.data] : []}
      empty={t("settings.empty")}
    >
      <div className="space-y-4">
        <FieldsGrid
          specs={specs}
          values={current}
          onChange={(patch) => canEdit && setValues({ ...current, ...patch })}
        />
        {canEdit && (
          <div className="flex justify-end">
            <Button
              disabled={!Object.keys(body).length || send.isPending}
              onClick={() => void run(() => send.mutateAsync({ method: "put", path: `${Q}/settings`, body }), t("settings.saved")).then((ok) => ok && setValues(null))}
            >
              {t("common.save")}
            </Button>
          </div>
        )}
      </div>
    </QueryBlock>
  );
}

function RuleSheet({ rule, onOpenChange }: { rule: SegregationRule; onOpenChange: () => void }) {
  const { t } = useTranslation("restaurant/quality");
  const { branches } = useBranchContext();
  const send = qlt.useAreaSend();
  const run = useRun();
  const [enabled, setEnabled] = useState(rule.is_enabled);
  const [exempt, setExempt] = useState<string[]>(rule.exempt_branch_ids ?? []);
  const [reason, setReason] = useState("");
  const [tried, setTried] = useState(false);
  const needReason = segregationReasonNeeded(rule, { is_enabled: enabled, exempt_branch_ids: exempt });

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t(`segregation.rules.${rule.key ?? rule.scope ?? "other"}`, { defaultValue: t("segregation.rules.other") })}
      description={t("segregation.hint")}
      submitLabel={t("common.save")}
      isSubmitting={send.isPending}
      isDirty
      size="md"
      onSubmit={async () => {
        setTried(true);

        if (needReason && reason.trim().length < 3) return;

        if (await run(() => send.mutateAsync({ method: "put", path: `${Q}/segregation-rules/${rule.id}`, body: { is_enabled: enabled, exempt_branch_ids: exempt, reason: reason.trim() || undefined } }))) onOpenChange();
      }}
    >
      <label className="flex items-center justify-between gap-3 type-body-sm font-medium text-fg">
        {t("segregation.enabled")}
        <Switch
          checked={enabled}
          onCheckedChange={setEnabled}
        />
      </label>
      <fieldset className="space-y-2">
        <legend className="type-body-sm font-medium text-fg">{t("segregation.exempt")}</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {branches.map((branch) => (
            <label
              key={branch.id}
              className="flex items-center gap-2 type-body-sm text-fg"
            >
              <Checkbox
                checked={exempt.includes(branch.id)}
                onCheckedChange={(checked) => setExempt((before) => (checked === true ? [...before, branch.id] : before.filter((id) => id !== branch.id)))}
              />
              {branch.name}
            </label>
          ))}
        </div>
      </fieldset>
      <FormField
        id="segregation-reason"
        label={t("common.reason")}
        required={needReason}
        error={tried && needReason && reason.trim().length < 3 ? t("segregation.reasonRequired") : undefined}
      >
        <Textarea
          id="segregation-reason"
          rows={3}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

function SegregationTab() {
  const { t } = useTranslation("restaurant/quality");
  const canEdit = useCan(QLT.segregationConfigure);
  const branchName = useBranchName();
  const query = qlt.useAreaList<SegregationRule>(["segregation"], `${Q}/segregation-rules`);
  const send = qlt.useAreaSend();
  const [editing, setEditing] = useState<SegregationRule | null>(null);
  const [disabling, setDisabling] = useState(false);
  const rows = query.data ?? [];

  return (
    <div className="space-y-4">
      <InfoBanner title={t("segregation.hint")} />
      <QueryBlock
        query={query}
        rows={rows}
        empty={t("segregation.empty")}
      >
        <RowsTable
          rows={rows}
          rowKey={(row) => row.id}
          columns={[
            { key: "rule", label: t("segregation.rule"), render: (row) => <span className="font-semibold text-fg">{t(`segregation.rules.${row.key ?? row.scope ?? "other"}`, { defaultValue: t("segregation.rules.other") })}</span> },
            { key: "on", label: t("common.status"), render: (row) => <Pill tone={row.is_enabled ? "success" : "warning"}>{row.is_enabled ? t("common.active") : t("common.inactive")}</Pill> },
            { key: "exempt", label: t("segregation.exempt"), render: (row) => (row.exempt_branch_ids ?? []).map(branchName).filter(Boolean).join("، ") || "—" },
            { key: "why", label: t("common.reason"), render: (row) => row.exemption_reason ?? "—" },
            {
              key: "act",
              label: <span className="sr-only">{t("common.actions")}</span>,
              render: (row) =>
                canEdit ? (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => setEditing(row)}
                  >
                    {t("common.edit")}
                  </Button>
                ) : null,
            },
          ]}
        />
      </QueryBlock>
      {canEdit && (
        <Button
          variant="outline"
          onClick={() => setDisabling(true)}
        >
          {t("segregation.disableAll")}
        </Button>
      )}
      {editing && (
        <RuleSheet
          rule={editing}
          onOpenChange={() => setEditing(null)}
        />
      )}
      {disabling && (
        <SpecSheet
          title={t("segregation.disableAll")}
          description={t("segregation.disableAllHint")}
          destructive
          submitLabel={t("segregation.disableAll")}
          specs={[
            { key: "reason", label: t("common.reason"), kind: "textarea", required: true, minLength: 3 },
            { key: "confirm", label: t("segregation.confirm"), kind: "switch" },
          ]}
          validate={(values) => (values.confirm === "true" ? null : t("segregation.confirmRequired"))}
          onSubmit={(values) => send.mutateAsync({ method: "put", path: `${Q}/segregation-rules/bulk`, body: { is_enabled: false, confirm: true, reason: values.reason.trim() } })}
          onOpenChange={() => setDisabling(false)}
        />
      )}
    </div>
  );
}

/*
 * ==========================================
 * QUALITY SETTINGS — /quality/settings (K4 §1, §10)
 * ==========================================
 */
export function QualitySettingsPage() {
  const { t } = useTranslation("restaurant/quality");
  const canSegregation = useCan(QLT.segregationView);

  return (
    <TabbedPage
      title={t("settings.title")}
      description={t("settings.description")}
      label={t("settings.title")}
      tabs={[
        { value: "general", label: t("settings.general"), content: <GeneralTab /> },
        { value: "segregation", label: t("segregation.title"), hidden: !canSegregation, content: <SegregationTab /> },
      ]}
    />
  );
}
