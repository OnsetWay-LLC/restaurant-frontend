import {
  useState,
} from "react";

import {
  CircleCheck,
  CircleOff,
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
  Badge,
  Button,
  FormField,
  Input,
  Select,
  Skeleton,
  Switch,
  toast,
} from "@onsetway/ui";

import {
  ALL_BRANCHES,
} from "../../../branch/branch.types";

import {
  useBranchContext,
} from "../../../branch/branch-context";

import {
  FormSheet,
} from "../../../templates/FormSheet";

import {
  MNU,
  pickName,
  rowsFromWindows,
  scheduleProblem,
  type ScheduleRow,
} from "../menu-common";

import {
  ScheduleEditor,
  Section,
} from "../menu-ui";

import {
  futureIso,
  useItemAvailability,
  useOptionOverride,
  useResume,
  useSuspend,
} from "./item-extras";

import {
  useItemSchedule,
  useSaveSchedule,
  type MenuItemDetail,
  type ScheduleOwner,
  type ScheduleReply,
} from "./items";

/*
 * Pause the item in one branch (86), with an
 * optional time it comes back by itself.
 */
function SuspendSheet({
  itemId,
  branchId,
  onOpenChange,
}: {
  itemId: string;
  branchId: string;
  onOpenChange: () => void;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const showError =
    useErrorToast();

  const suspend =
    useSuspend();

  const [
    reason,
    setReason,
  ] =
    useState("");

  const [
    until,
    setUntil,
  ] =
    useState("");

  const untilProblem =
    until && !futureIso(until) ? t("branchTab.errors.future") : undefined;

  return (
    <FormSheet
      open
      onOpenChange={onOpenChange}
      title={t("branchTab.suspendTitle")}
      description={t("branchTab.suspendDescription")}
      submitLabel={t("branchTab.suspend")}
      submitVariant="destructive"
      submitDisabled={!reason.trim() || Boolean(untilProblem)}
      isSubmitting={suspend.isPending}
      isDirty={Boolean(reason || until)}
      size="sm"
      onSubmit={async () => {
        try {
          await suspend.mutateAsync({ id: itemId, branchId, reason, autoResetAt: futureIso(until) });
          toast.success(t("branchTab.suspended"));
          onOpenChange();
        } catch (error) {
          showError(error);
        }
      }}
    >
      <FormField
        id="suspend-reason"
        label={t("branchTab.reason")}
        description={t("branchTab.reasonHint")}
        required
      >
        <Input
          id="suspend-reason"
          maxLength={200}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormField>
      <FormField
        id="suspend-until"
        label={t("branchTab.autoReset")}
        description={t("branchTab.autoResetHint")}
        error={untilProblem}
      >
        <Input
          id="suspend-until"
          type="datetime-local"
          dir="ltr"
          value={until}
          onChange={(event) => setUntil(event.target.value)}
        />
      </FormField>
    </FormSheet>
  );
}

/*
 * The branch's own hours. Empty goes back to the
 * general hours. Combos use it too (`owner`,
 * with their own wording for where the hours
 * come from: `sourceKey`).
 */
export function BranchSchedule({
  itemId,
  branchId,
  reply,
  owner = "/menu/items",
  sourceKey = "branchTab.source",
}: {
  itemId: string;
  branchId: string;
  reply: ScheduleReply;
  owner?: ScheduleOwner;
  sourceKey?: string;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const showError =
    useErrorToast();

  const save =
    useSaveSchedule(owner);

  const canEdit =
    useCan(MNU.availability);

  const own =
    reply.branch_windows ?? (reply.source === "branch" ? reply.windows : []);

  const [
    rows,
    setRows,
  ] =
    useState<ScheduleRow[]>(() => rowsFromWindows(own));

  const [
    changed,
    setChanged,
  ] =
    useState(false);

  const problem =
    scheduleProblem(rows);

  const submit =
    async (next: ScheduleRow[]) => {
      try {
        await save.mutateAsync({ id: itemId, branchId, rows: next });
        toast.success(t("branchTab.hoursSaved"));
        setRows(next);
        setChanged(false);
      } catch (error) {
        showError(error);
      }
    };

  return (
    <Section
      title={t("branchTab.hoursTitle")}
      description={t(`${sourceKey}.${reply.source ?? (own.length ? "branch" : "general")}`)}
    >
      <ScheduleEditor
        rows={rows}
        disabled={!canEdit}
        emptyText={t("branchTab.noOwnHours")}
        onChange={(next) => {
          setRows(next);
          setChanged(true);
        }}
      />
      {changed && problem && <p className="type-caption text-danger">{t(problem)}</p>}
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <Button
            size="sm"
            disabled={!changed || Boolean(problem) || save.isPending}
            onClick={() => {
              void submit(rows);
            }}
          >
            {t("branchTab.saveHours")}
          </Button>
          {own.length > 0 && (
            <Button
              size="sm"
              variant="ghost"
              disabled={save.isPending}
              onClick={() => {
                void submit([]);
              }}
            >
              {t("branchTab.useGeneral")}
            </Button>
          )}
        </div>
      )}
    </Section>
  );
}

/*
 * ==========================================
 * ITEM — IN EACH BRANCH (§5, §8, v2.0 §2.5–§2.7)
 * ==========================================
 *
 * Whether the chosen branch is selling it now and
 * why not; pausing it there (86); the branch's
 * own hours; and add-on options turned off there.
 */
export function ItemBranchTab({
  item,
}: {
  item: MenuItemDetail;
}) {
  const {
    t,
  } =
    useTranslation(
      "restaurant/menu",
    );

  const language =
    i18n.resolvedLanguage ?? "en";

  const showError =
    useErrorToast();

  const {
    branches,
    selectedBranchId,
  } =
    useBranchContext();

  const canSuspend =
    useCan(MNU.suspend);

  const canOverride =
    useCan(MNU.optionBranch);

  const usable =
    branches.filter((branch) => !item.branch_id || branch.id === item.branch_id);

  const [
    branchId,
    setBranchId,
  ] =
    useState(() => (selectedBranchId && selectedBranchId !== ALL_BRANCHES && usable.some((branch) => branch.id === selectedBranchId) ? selectedBranchId : (usable[0]?.id ?? "")));

  const [
    suspending,
    setSuspending,
  ] =
    useState(false);

  const availability =
    useItemAvailability(item.id, branchId);

  const schedule =
    useItemSchedule(branchId ? item.id : undefined, branchId || undefined);

  const resume =
    useResume();

  const override =
    useOptionOverride();

  if (!usable.length) return <p className="type-body-sm text-fg-secondary">{t("branchTab.noBranches")}</p>;

  const state =
    availability.data;

  const suspension =
    state?.suspension && !state.suspension.ended_at ? state.suspension : null;

  const options =
    item.modifier_groups.flatMap((group) => group.options.filter((option) => option.status === "active").map((option) => ({ group, option })));

  return (
    <div className="space-y-5">
      <FormField
        id="item-branch-pick"
        label={t("shared.branch")}
        className="max-w-sm"
      >
        <Select
          aria-label={t("shared.branch")}
          dir={i18n.dir()}
          value={branchId}
          onValueChange={setBranchId}
          options={usable.map((branch) => ({ value: branch.id, label: branch.name }))}
        />
      </FormField>

      <Section title={t("branchTab.nowTitle")}>
        {availability.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : availability.isError ? (
          <QueryErrorState
            error={availability.error}
            onRetry={() => {
              void availability.refetch();
            }}
          />
        ) : state ? (
          <div className="space-y-3">
            <p className="flex flex-wrap items-center gap-2 type-body font-semibold text-fg">
              {state.available ? (
                <CircleCheck
                  aria-hidden="true"
                  className="size-5 text-success"
                />
              ) : (
                <CircleOff
                  aria-hidden="true"
                  className="size-5 text-danger"
                />
              )}
              {state.available ? t("branchTab.available") : t(`branchTab.reasons.${state.reason ?? "item_not_active"}`)}
              <Badge variant="neutral">{t("branchTab.localTime", { time: state.local_time })}</Badge>
            </p>
            {state.today_windows.length > 0 && (
              <p className="type-body-sm text-fg-secondary">
                {t("branchTab.today", { times: state.today_windows.map((window) => `${window.start_time}–${window.end_time}`).join(" · ") })}
              </p>
            )}
            {suspension && (
              <div className="space-y-1 rounded-card border border-border bg-surface-muted p-3 type-body-sm text-fg">
                <p>{t("branchTab.suspendedSince", { time: formatDateTime(suspension.started_at, language) })}</p>
                {suspension.reason && <p>{t("branchTab.reasonIs", { reason: suspension.reason })}</p>}
                {suspension.source === "auto" && <p>{t("branchTab.autoSource", { items: new Intl.ListFormat(language).format((suspension.auto_missing ?? []).map((row) => row.item_name)) })}</p>}
                {suspension.auto_reset_at && <p>{t("branchTab.backAt", { time: formatDateTime(suspension.auto_reset_at, language) })}</p>}
              </div>
            )}
            {canSuspend && (
              suspension ? (
                <Button
                  variant="outline"
                  disabled={resume.isPending}
                  onClick={() => {
                    void resume
                      .mutateAsync({ id: item.id, recordId: suspension.id })
                      .then(() => toast.success(t("branchTab.resumed")))
                      .catch(showError);
                  }}
                >
                  {t("branchTab.resume")}
                </Button>
              ) : (
                <Button
                  variant="destructive-outline"
                  onClick={() => setSuspending(true)}
                >
                  {t("branchTab.suspend")}
                </Button>
              )
            )}
          </div>
        ) : null}
      </Section>

      {schedule.data && (
        <BranchSchedule
          key={branchId}
          itemId={item.id}
          branchId={branchId}
          reply={schedule.data}
        />
      )}

      {options.length > 0 && (
        <Section
          title={t("branchTab.optionsTitle")}
          description={t("branchTab.optionsHint")}
        >
          <ul className="divide-y divide-border">
            {options.map(({ group, option }) => {
              const off = (option.branch_overrides ?? []).find((row) => row.branch_id === branchId);

              return (
                <li
                  key={option.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <span className="min-w-0">
                    <bdi className="block type-body-sm font-semibold text-fg">{pickName(option, language)}</bdi>
                    <span className="type-caption text-fg-secondary">
                      <bdi>{pickName(group, language)}</bdi>
                      {off?.expires_at ? ` · ${t("branchTab.offUntil", { time: formatDateTime(off.expires_at, language) })}` : ""}
                    </span>
                  </span>
                  <Switch
                    aria-label={t("branchTab.optionOn", { name: pickName(option, language) })}
                    checked={!off}
                    disabled={!canOverride || override.isPending}
                    onCheckedChange={(on) => {
                      void override
                        .mutateAsync({ optionId: option.id, branchId, off: !on })
                        .then(() => toast.success(t(on ? "branchTab.optionBack" : "branchTab.optionOff")))
                        .catch(showError);
                    }}
                  />
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {suspending && (
        <SuspendSheet
          itemId={item.id}
          branchId={branchId}
          onOpenChange={() => setSuspending(false)}
        />
      )}
    </div>
  );
}
