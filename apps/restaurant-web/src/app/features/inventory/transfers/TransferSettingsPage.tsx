import {
  useMemo,
  useState,
} from "react";

import {
  AlarmClock,
  Building2,
  Play,
  Repeat,
  Scale,
  Sparkles,
} from "lucide-react";

import {
  i18n,
  useTranslation,
} from "@onsetway/i18n";

import {
  Button,
  ChoiceChip,
  ErrorState,
  FormField,
  Input,
  PageHeader,
  SelectableCardGroup,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  mapServerError,
  type FormAlert,
} from "../../../lib/server-errors";

import {
  useHeadOfficeCan,
} from "../../../lib/use-head-office-can";

import {
  FormAlertBox,
} from "../../../templates/FormAlertBox";

import {
  LeavePageGuard,
} from "../../../templates/LeavePageGuard";

import {
  useRoleName,
} from "../../approvals/components/use-role-name";

import {
  roleLabel,
} from "../../security/roles/role-logic";

import {
  useRoleCatalog,
} from "../../security/users/users.queries";

import {
  TRF,
} from "../inventory-permissions";

import {
  SettingsCard,
} from "../components/SettingsCard";

import {
  BackToTransfers,
} from "./components/BackToTransfers";

import {
  buildSettingsPatch,
  settingsToForm,
  validateSettingsForm,
  type SettingsFormErrors,
} from "./transfer-admin-logic";

import {
  useRunEscalations,
  useTransferSettings,
  useUpdateTransferSettings,
} from "./transfer-admin.queries";

import {
  ESCALATION_HOUR_FIELDS,
  VARIANCE_BEARERS,
  type TransferSettings,
  type TransferSettingsForm,
} from "./transfer-admin.types";

/*
 * ==========================================
 * TRANSFER SETTINGS — /inventory/transfers/settings
 * ==========================================
 *
 * GET   /transfers/settings     trf.settings.view (head office)
 * PATCH /transfers/settings     trf.settings.configure (head office)
 * POST  /transfers/escalations/run  trf.settings.configure
 *
 * - Parent-branch approval (off by default):
 *   a transfer between two branches also
 *   waits for one of these roles
 * - Escalation timers (hours): remind, then
 *   escalate an unsigned request; escalate a
 *   variance left unclassified (level 1, then
 *   level 2 = general manager)
 * - Who bears a variance: source /
 *   destination / split
 * - Recurring transfers and suggestions on /
 *   off
 *
 * Role codes are never shown — names only.
 */
export function TransferSettingsPage() {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tCommon,
  } =
    useTranslation(
      "common",
    );

  const query =
    useTransferSettings();

  return (
    <div className="space-y-5">
      <BackToTransfers />

      <PageHeader
        title={t("transferSettings.title")}
        description={t(
          "transferSettings.description",
        )}
      />

      {query.isPending ? (
        <div
          aria-busy="true"
          className="space-y-3"
        >
          <Skeleton className="h-36 rounded-card" />
          <Skeleton className="h-48 rounded-card" />
        </div>
      ) : query.isError ? (
        <div className="rounded-card border border-border bg-surface py-10">
          <ErrorState
            title={tCommon("composite.errorTitle")}
            description={tCommon(
              "composite.errorDescription",
            )}
            retryLabel={tCommon("composite.retry")}
            onRetry={() => {
              void query.refetch();
            }}
          />
        </div>
      ) : (
        <SettingsForm
          settings={query.data}
        />
      )}
    </div>
  );
}

function SettingsForm({
  settings,
}: {
  settings: TransferSettings;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/inventory",
    );

  const {
    t: tErrors,
  } =
    useTranslation(
      "errors",
    );

  const canConfigure =
    useHeadOfficeCan(
      TRF.settingsConfigure,
    );

  const update =
    useUpdateTransferSettings();

  const run =
    useRunEscalations();

  const roles =
    useRoleCatalog(
      canConfigure,
    );

  const roleName =
    useRoleName(
      canConfigure,
    );

  const [
    saved,
    setSaved,
  ] =
    useState<TransferSettings>(settings);

  const [
    form,
    setForm,
  ] =
    useState<TransferSettingsForm>(
      () => settingsToForm(settings),
    );

  const [
    errors,
    setErrors,
  ] =
    useState<SettingsFormErrors>({});

  const [
    alert,
    setAlert,
  ] =
    useState<FormAlert | null>(null);

  const isDirty =
    useMemo(
      () =>
        Object.keys(
          buildSettingsPatch(
            saved,
            form,
          ),
        ).length > 0,
      [saved, form],
    );

  const change =
    (next: Partial<TransferSettingsForm>) => {
      setForm((current) => ({
        ...current,
        ...next,
      }));
      setErrors({});
    };

  const activeRoles =
    (roles.data ?? []).filter(
      (role) =>
        role.isActive,
    );

  /*
   * Chosen roles first (even when the role
   * list can't be read), then the rest.
   */
  const roleChips =
    [
      ...form.parentApprovalRoleCodes.map(
        (code) => {
          const role =
            activeRoles.find(
              (entry) =>
                entry.code === code,
            );

          return {
            code,
            label: role
              ? roleLabel(role)
              : roleName(code),
          };
        },
      ),
      ...activeRoles
        .filter(
          (role) =>
            !form.parentApprovalRoleCodes.includes(role.code),
        )
        .map((role) => ({
          code: role.code,
          label: roleLabel(role),
        })),
    ];

  const onSubmit =
    async () => {
      const found =
        validateSettingsForm(form);

      setErrors(found);
      setAlert(null);

      if (Object.keys(found).length > 0) {
        return;
      }

      try {
        const next =
          await update.mutateAsync(
            buildSettingsPatch(
              saved,
              form,
            ),
          );

        setSaved(next);
        setForm(settingsToForm(next));
        toast.success(
          t("transferSettings.saved"),
        );
      } catch (error) {
        setAlert(
          mapServerError(error).alert ?? {
            messageKey: "server.GENERIC",
          },
        );
      }
    };

  const runNow =
    async () => {
      try {
        const counters =
          await run.mutateAsync();

        const total =
          Object.values(counters).reduce(
            (sum, value) =>
              sum +
              (typeof value === "number" ? value : 0),
            0,
          );

        toast.success(
          t("transferSettings.escalation.ran", {
            count: total,
          }),
        );
      } catch (error) {
        const mapped =
          mapServerError(error);

        toast.error(
          tErrors(
            mapped.alert?.messageKey ??
              "server.GENERIC",
            mapped.alert?.values,
          ),
        );
      }
    };

  const hourField =
    (field: (typeof ESCALATION_HOUR_FIELDS)[number]) => (
      <FormField
        key={field}
        id={`trf-settings-${field}`}
        label={t(`transferSettings.hours.${field}.label`)}
        description={t(
          `transferSettings.hours.${field}.hint`,
        )}
        error={
          errors[field]
            ? t(errors[field])
            : undefined
        }
      >
        <div className="flex items-center gap-2">
          <Input
            id={`trf-settings-${field}`}
            inputMode="numeric"
            dir="ltr"
            autoComplete="off"
            className="max-w-28 tabular-nums"
            disabled={
              !canConfigure ||
              !form.escalationEnabled
            }
            isInvalid={Boolean(errors[field])}
            value={form[field]}
            onChange={(event) =>
              change({
                [field]:
                  event.target.value,
              })
            }
          />
          <span className="type-body-sm text-fg-secondary">
            {t("transferSettings.hours.unit")}
          </span>
        </div>
      </FormField>
    );

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit();
      }}
      className="space-y-4"
    >
      <LeavePageGuard
        when={isDirty}
      />

      <FormAlertBox alert={alert} />

      <SettingsCard
        icon={<Building2 />}
        title={t("transferSettings.parent.title")}
        description={t(
          "transferSettings.parent.description",
        )}
        action={
          <Switch
            aria-label={t("transferSettings.parent.title")}
            checked={form.requireParentApproval}
            disabled={!canConfigure}
            onCheckedChange={(checked) =>
              change({
                requireParentApproval:
                  checked,
              })
            }
          />
        }
      >
        {form.requireParentApproval && (
          <div className="space-y-1.5">
            <p className="type-label font-medium text-fg">
              {t("transferSettings.parent.roles")}
            </p>
            <p className="type-caption text-fg-muted">
              {t("transferSettings.parent.rolesHint")}
            </p>
            <div
              role="group"
              aria-label={t(
                "transferSettings.parent.roles",
              )}
              className="flex flex-wrap gap-1.5"
            >
              {roleChips.map(
                (chip) => {
                  const on =
                    form.parentApprovalRoleCodes.includes(
                      chip.code,
                    );

                  return (
                    <ChoiceChip
                      key={chip.code}
                      selected={on}
                      aria-pressed={on}
                      disabled={!canConfigure}
                      onClick={() =>
                        change({
                          parentApprovalRoleCodes: on
                            ? form.parentApprovalRoleCodes.filter(
                                (code) =>
                                  code !== chip.code,
                              )
                            : [
                                ...form.parentApprovalRoleCodes,
                                chip.code,
                              ],
                        })
                      }
                    >
                      {chip.label}
                    </ChoiceChip>
                  );
                },
              )}
            </div>
            {errors.parentApprovalRoleCodes && (
              <p
                role="alert"
                className="type-caption text-danger"
              >
                {t(
                  errors.parentApprovalRoleCodes,
                )}
              </p>
            )}
          </div>
        )}
      </SettingsCard>

      <SettingsCard
        icon={<AlarmClock />}
        title={t("transferSettings.escalation.title")}
        description={t(
          "transferSettings.escalation.description",
        )}
        action={
          <Switch
            aria-label={t(
              "transferSettings.escalation.title",
            )}
            checked={form.escalationEnabled}
            disabled={!canConfigure}
            onCheckedChange={(checked) =>
              change({
                escalationEnabled:
                  checked,
              })
            }
          />
        }
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {ESCALATION_HOUR_FIELDS.map(
            hourField,
          )}
        </div>
        {canConfigure && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <p className="type-caption text-fg-muted">
              {t("transferSettings.escalation.auto")}
            </p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              isLoading={run.isPending}
              onClick={() => {
                void runNow();
              }}
            >
              <Play
                aria-hidden="true"
                className="size-4"
              />
              {t("transferSettings.escalation.runNow")}
            </Button>
          </div>
        )}
      </SettingsCard>

      <SettingsCard
        icon={<Scale />}
        title={t("transferSettings.bearer.title")}
        description={t(
          "transferSettings.bearer.description",
        )}
      >
        <SelectableCardGroup
          aria-label={t(
            "transferSettings.bearer.title",
          )}
          dir={i18n.dir()}
          value={form.varianceBearer}
          onValueChange={(value) => {
            if (
              canConfigure &&
              VARIANCE_BEARERS.includes(
                value as TransferSettings["varianceBearer"],
              )
            ) {
              change({
                varianceBearer:
                  value as TransferSettings["varianceBearer"],
              });
            }
          }}
          className="grid gap-2 sm:grid-cols-3"
          options={VARIANCE_BEARERS.map(
            (bearer) => ({
              value: bearer,
              title: t(
                `transferSettings.bearer.${bearer}.title`,
              ),
              description: t(
                `transferSettings.bearer.${bearer}.description`,
              ),
              disabled: !canConfigure,
            }),
          )}
        />
      </SettingsCard>

      <SettingsCard
        icon={<Repeat />}
        title={t("transferSettings.recurring.title")}
        description={t(
          "transferSettings.recurring.description",
        )}
        action={
          <Switch
            aria-label={t(
              "transferSettings.recurring.title",
            )}
            checked={form.recurringEnabled}
            disabled={!canConfigure}
            onCheckedChange={(checked) =>
              change({
                recurringEnabled:
                  checked,
              })
            }
          />
        }
      />

      <SettingsCard
        icon={<Sparkles />}
        title={t("transferSettings.suggestions.title")}
        description={t(
          "transferSettings.suggestions.description",
        )}
        action={
          <Switch
            aria-label={t(
              "transferSettings.suggestions.title",
            )}
            checked={form.suggestionsEnabled}
            disabled={!canConfigure}
            onCheckedChange={(checked) =>
              change({
                suggestionsEnabled:
                  checked,
              })
            }
          />
        }
      />

      {canConfigure ? (
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={
              !isDirty ||
              update.isPending
            }
            onClick={() => {
              setForm(settingsToForm(saved));
              setErrors({});
              setAlert(null);
            }}
          >
            {t("transferSettings.discard")}
          </Button>
          <Button
            type="submit"
            disabled={!isDirty}
            isLoading={update.isPending}
            loadingText={t("common.saving")}
          >
            {t("common.save")}
          </Button>
        </div>
      ) : (
        <p className="type-caption text-fg-muted">
          {t("transferSettings.readOnly")}
        </p>
      )}
    </form>
  );
}
